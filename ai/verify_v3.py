"""Verify numeric Python/C++ feature parity, model prediction, and cloud API with a local C++ compiler."""
import os,subprocess, tempfile,json,sys,importlib.util,shutil
from pathlib import Path
import numpy as np,joblib,pandas as pd
from feature_engine import extract_features,EDGE_FEATURES,EDGE_LABELS
from train_v3 import hard_vote

ROOT=Path(__file__).resolve().parent

def run(artifacts=None):
    root=Path(artifacts or ROOT)
    header=root/'edge/generated/model.h';feature_header=ROOT/'edge/BehaviorFeatures.h'
    model=joblib.load(root/'edge/generated/model.joblib')
    rng=np.random.default_rng(739)
    xyz=(rng.normal(0,.10,(250,3))+[.23,.14,.94]).astype(np.float32)
    expected=extract_features(xyz[None,:,:])[0]
    arr='\n'.join('  {'+','.join(f'{float(x):.9g}f' if '.' in f'{float(x):.9g}' or 'e' in f'{float(x):.9g}' else f'{float(x):.9g}.0f' for x in row)+'},' for row in xyz)
    code='''#include <cstdio>
#include "BehaviorFeatures.h"
#include "model.h"
int main() {
const float v[250][3] = {\n'''+arr+'''\n};
CattleCheckAI::BehaviorWindow w;
for(int i=0;i<250;i++)w.add(v[i][0],v[i][1],v[i][2]);
float f[15];w.extract(f);
for(int j=0;j<15;j++)printf("%.9g\\n",f[j]);
auto p=CattleCheckAI::predictBehaviorDetailed(f);
printf("%s\\n",p.label);
}
'''
    with tempfile.TemporaryDirectory() as tmp:
        src=Path(tmp)/'check.cpp';src.write_text(code)
        exe=Path(tmp)/'check'
        subprocess.run(['g++','-std=c++17','-Wall','-Wextra','-O2','-I'+str(feature_header.parent),'-I'+str(header.parent),str(src),'-o',str(exe)],check=True,capture_output=True,text=True)
        vals=subprocess.check_output([str(exe)],text=True).splitlines()
    actual=np.array([float(s) for s in vals[:15]])
    if not np.allclose(expected,actual,atol=5e-5,rtol=2e-4):
        print('DIFFERENCES:',[(EDGE_FEATURES[i],float(expected[i]),float(actual[i])) for i in range(15) if abs(expected[i]-actual[i])>5e-5]);raise AssertionError('C++ features mismatch Python')
    # Cross-language prediction using the C++-computed features.
    pred=model.predict(actual.reshape(1,-1).astype(np.float32))[0] if not hasattr(model,'estimators_') else hard_vote(model,actual.reshape(1,-1).astype(np.float32))[0][0]

    import json
    order=json.loads((root/'edge/generated/metrics.json').read_text())['selected_test']['per_class']
    label_order=sorted(k for k in order if k in EDGE_LABELS)
    expected_label=label_order[int(pred)]
    if expected_label!=vals[15] and vals[15]!='UNKNOWN':raise AssertionError(f'C++ prediction {vals[15]} != Python {expected_label}')
    print('C++ compiler succeeded; all 15 Python/C++ motion features agree; model prediction:',vals[15])
    # Additional Python vs C++ prediction parity on diverse simulated feature vectors.
    sample_csv=Path('data/synthetic_motion_features_v3.csv')
    if sample_csv.exists():
        samples=pd.read_csv(sample_csv,usecols=EDGE_FEATURES,nrows=120)[EDGE_FEATURES].to_numpy(dtype=np.float32)
    else:
        samples=np.tile(expected.reshape(1,-1),(120,1))
        samples+=rng.normal(0,.07,size=samples.shape).astype(np.float32)
    program='''#include <cstdio>
#include "model.h"
int main(){float f[CattleCheckAI::kModelFeatures];
while(true){for(int i=0;i<CattleCheckAI::kModelFeatures;i++){
 if(scanf("%f",&f[i])!=1)return 0;}
 puts(CattleCheckAI::predictBehavior(f));}
}
'''
    with tempfile.TemporaryDirectory() as tmp:
        src=Path(tmp)/'many.cpp';src.write_text(program)
        exe=Path(tmp)/'many'
        subprocess.run(['g++','-std=c++17','-O2','-I'+str(header.parent),str(src),'-o',str(exe)],check=True,capture_output=True,text=True)
        inp=''.join(' '.join(f'{v:.9g}' for v in vec)+'\n' for vec in samples)
        names=subprocess.run([str(exe)],input=inp,text=True,capture_output=True,check=True).stdout.splitlines()
    python_labels=[label_order[int(i)] for i in (hard_vote(model,samples)[0] if hasattr(model,'estimators_') else model.predict(samples).astype(int).reshape(-1))]
    mismatch=[i for i,(a,b) in enumerate(zip(names,python_labels)) if a!=b]
    if mismatch:raise AssertionError(f'C++ model disagrees with Python for {len(mismatch)} / {len(samples)} cases; examples {mismatch[:5]}')
    print('Python/C++ model labels agree on',len(samples),'additional windows')

    # FastAPI verification uses generated trusted local model file.
    import sys
    sys.path.insert(0,str(root/'cloud'))
    os.environ['MODEL_API_KEY']='test-secret'
    import app
    from fastapi.testclient import TestClient
    client=TestClient(app.app)
    assert client.get('/api/health').status_code==200
    example={'ambient_temp_c':30,'humidity_pct':75,'neck_surface_temp_c':36.8,
       'resting_min':29,'walking_min':8,'eating_min':13,'rumination_proxy_min':10,
       'activity_change_pct':-10,'surface_temp_change_c':0.3}
    assert client.post('/api/predict',json=example).status_code==401
    resp=client.post('/api/predict',json=example,headers={'x-model-api-key':'test-secret'})
    assert resp.status_code==200,resp.text
    print('Cloud endpoints passed; pattern:',resp.json()['pattern'])
if __name__=='__main__':run(sys.argv[1] if len(sys.argv)>1 else None)
