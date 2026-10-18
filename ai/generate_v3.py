"""Cattle Check v3: reproducible 100% synthetic feature-window and health scenario data.
This is a SOFTWARE DEMONSTRATION, not a cattle-data simulator validated by veterinarians.
"""
import argparse,csv,json
from pathlib import Path
import numpy as np
from feature_engine import (EDGE_FEATURES, HEALTH_FEATURES, EDGE_LABELS,HEALTH_LABELS,
                            ORIGIN,N_SAMPLES,SAMPLE_RATE_HZ,extract_features)

# Motion generator: four invented, overlapping signal families, NOT biological measurements.
def motion_batch(rng,n,cls,cow,orientation,gain,noise_profile,stress=False):
    t=np.arange(N_SAMPLES,dtype=np.float32)[None,:]/SAMPLE_RATE_HZ
    n0=len(cls)
    gravity=orientation[cow] + rng.normal(0,0.02 if not stress else 0.07,(n0,3)).astype(np.float32)
    gravity=gravity / np.linalg.norm(gravity,axis=1,keepdims=True)
    a=gravity[:,None,:].repeat(N_SAMPLES,axis=1).copy()
    # Persistent cow-specific profile; extra sensor noise under simulation shift.
    base_noise=noise_profile[cow]*rng.uniform(.70,1.35,n0)
    if stress:base_noise*=rng.uniform(1.35,2.05,n0)
    a+=rng.normal(size=a.shape).astype(np.float32)*base_noise[:,None,None]
    amp=np.zeros(n0,dtype=np.float32); hz=np.zeros(n0,dtype=np.float32)
    slow=np.zeros(n0,dtype=np.float32); transient=np.zeros(n0,dtype=np.float32)
    phase=rng.uniform(0,2*np.pi,n0).astype(np.float32)
    phase2=rng.uniform(0,2*np.pi,n0).astype(np.float32)
    rest=cls==0; walk=cls==1; eat=cls==2; rum=cls==3
    # Stationary + breathing, occasional animal adjustment.
    amp[rest]=rng.uniform(.005,.030,rest.sum());hz[rest]=rng.uniform(.13,.40,rest.sum())
    # Gait periodicity and shocks, with overlapping slow/fast movement.
    amp[walk]=rng.uniform(.095,.255,walk.sum());hz[walk]=rng.uniform(.8,1.9,walk.sum())
    transient[walk]=rng.uniform(.03,.12,walk.sum())
    # More irregular chewing/head movement with frequent bursts.
    amp[eat]=rng.uniform(.035,.145,eat.sum());hz[eat]=rng.uniform(.5,1.7,eat.sum())
    slow[eat]=rng.uniform(.018,.09,eat.sum());transient[eat]=rng.uniform(.035,.13,eat.sum())
    # Relatively rhythmic repeated chewing, some overlapping noisy behavior.
    amp[rum]=rng.uniform(.025,.14,rum.sum());hz[rum]=rng.uniform(.95,1.8,rum.sum())
    slow[rum]=rng.uniform(.005,.045,rum.sum());transient[rum]=rng.uniform(.001,.05,rum.sum())
    amp*=gain[cow]*rng.uniform(.82,1.19,n0)
    if stress:amp*=rng.uniform(.66,1.43,n0)
    # Different pulse shapes for simulated gait/eating/chewing are assumptions.
    theta=2*np.pi*hz[:,None]*t+phase[:,None]
    sig=(amp[:,None]*np.sin(theta)).astype(np.float32)
    pulse=(np.sin(theta+phase2[:,None]) + .28*np.sin(2*theta)).astype(np.float32)
    a[:,:,0]+=sig
    a[:,:,1]+=(.54*amp[:,None]*pulse+slow[:,None]*np.sin(2*np.pi*.22*t+phase2[:,None])).astype(np.float32)
    a[:,:,2]+=(.34*amp[:,None]*np.cos(theta*1.03)).astype(np.float32)
    # Random sparse bumps; eating typically more bursts than rumination.
    p=np.where(rest,.003,np.where(walk,.019,np.where(eat,.045,.006)))
    if stress:p*=rng.uniform(.75,1.8,n0)
    spikes=rng.random((n0,N_SAMPLES))<p[:,None]
    signs=rng.choice(np.array([-1.,1.],dtype=np.float32),size=(n0,N_SAMPLES))
    a[:,:,1]+= (spikes*signs*rng.uniform(.45,1.0,(n0,N_SAMPLES))*transient[:,None]).astype(np.float32)
    # A sub-group swaps signal styles; ensures ambiguous examples remain.
    overlap=(rng.random(n0)<.12) & (eat | rum)
    a[overlap,:,0] += (.035*np.sin(2*np.pi*1.3*t)).astype(np.float32)
    # Occasional off-balance / mount movement, exaggerated in stress generator.
    wobble=rng.random(n0)<(.035 if not stress else .12)
    if wobble.any():
        a[wobble,:,2]+=rng.uniform(-.08,.08,(wobble.sum(),1)).astype(np.float32)*np.sin(2*np.pi*.35*t)
    return a

def generate_motion(path,count,cows,seed,stress=False,batch=512):
    rng=np.random.default_rng(seed+ (90002 if stress else 0))
    orient=rng.normal(size=(cows,3)).astype(np.float32)
    orient/=np.linalg.norm(orient,axis=1,keepdims=True)
    gain=rng.uniform(.78,1.25,cows)
    noise=rng.uniform(.007,.033,cows)
    with open(path,'w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['window_id','cow_id','label',*EDGE_FEATURES,'data_origin','generator_family'])
        for k in range(0,count,batch):
            n=min(batch,count-k)
            cow=rng.integers(0,cows,n)
            cls=rng.integers(0,4,n)
            a=motion_batch(rng,n,cls,cow,orient,gain,noise,stress)
            feat=extract_features(a)
            for j in range(n):
                w.writerow([f'V3_{"SHIFT" if stress else "BASE"}_{k+j:09d}',
                  f'SIM_{cow[j]+1:05d}',EDGE_LABELS[cls[j]],
                  *[f'{x:.7f}' for x in feat[j]],ORIGIN,'SHIFT' if stress else 'BASE'])
            if (k//batch)%max(1,(100000//batch))==0:print(f'Motion {"shift" if stress else "base"}: {k+n:,}/{count:,}',flush=True)

def generate_health(path,count,cows,seed,stress=False,batch=50000):
    rng=np.random.default_rng(seed+ (90003 if stress else 7000))
    cowtemp=rng.normal(0,.33,cows)
    cw=rng.normal(0,1.6,cows)
    with open(path,'w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['cow_id','synthetic_hour',*HEALTH_FEATURES,'pattern_label','data_origin','generator_family'])
        for k in range(0,count,batch):
            n=min(batch,count-k)
            cow=rng.integers(0,cows,n)
            scenario=rng.integers(0,4,n)
            hour=(k+np.arange(n))%24
            temp=28+3.8*np.sin(2*np.pi*(hour-9)/24)+cw[cow]+rng.normal(0,2.6,n)
            humid=70-7*np.sin(2*np.pi*(hour-9)/24)+rng.normal(0,10.3,n)
            walk=np.clip(rng.normal(10,5.3,n),0,36)
            eat=np.clip(rng.normal(13,5.3,n),0,39)
            rum=np.clip(rng.normal(10.3,4.2,n),0,28)
            activity=rng.normal(0,21,n); rise=rng.normal(0,.4,n)
            heat=scenario==1;low=scenario==2;restless=scenario==3
            temp[heat]+=rng.normal(5.7,2.8,heat.sum());humid[heat]+=rng.normal(7,8,heat.sum())
            walk[heat]*=rng.uniform(.45,1.0,heat.sum());rum[heat]*=rng.uniform(.40,.94,heat.sum())
            activity[heat]-=rng.uniform(6,28,heat.sum());rise[heat]+=rng.normal(.65,.50,heat.sum())
            walk[low]*=rng.uniform(.16,.67,low.sum());eat[low]*=rng.uniform(.35,.93,low.sum())
            rum[low]*=rng.uniform(.4,.92,low.sum());activity[low]-=rng.uniform(25,65,low.sum())
            walk[restless]+=rng.uniform(4,17,restless.sum());rum[restless]*=rng.uniform(.35,.95,restless.sum())
            activity[restless]+=rng.uniform(24,75,restless.sum())
            if stress:
                temp+=rng.normal(0,2.5,n)
                humid+=rng.normal(0,9,n)
                # Inference against imprecise/corrupted behavior summaries.
                moved=np.minimum(rum,rng.uniform(0,5,n));rum-=moved;eat+=moved
                moved2=np.minimum(eat,rng.uniform(0,3,n));eat-=moved2;rum+=moved2
                walk+=rng.normal(0,2.5,n)
                activity+=rng.normal(0,22,n)
                rise+=rng.normal(0,.5,n)
            temp=np.clip(temp,10,49);humid=np.clip(humid,15,99.5)
            walk=np.clip(walk,0,50);eat=np.clip(eat,0,48);rum=np.clip(rum,0,45)
            total=walk+eat+rum
            scale=np.minimum(1,59.0/np.maximum(total,1e-8))
            walk*=scale;eat*=scale;rum*=scale
            rest=60-walk-eat-rum
            surface=np.clip(35.0+cowtemp[cow]+.16*(temp-27)+rise+rng.normal(0,.35,n),26,44)
            if stress:surface=np.clip(surface+rng.normal(0,.55,n),26,44)
            cols=np.column_stack([temp,humid,surface,rest,walk,eat,rum,activity,rise])
            for j in range(n):
                w.writerow([f'SIM_{cow[j]+1:05d}',f'H_{k+j:09d}',
                            *[f'{x:.4f}' for x in cols[j]],HEALTH_LABELS[scenario[j]],ORIGIN,
                            'SHIFT' if stress else 'BASE'])
        print(f'Cloud {"shift" if stress else "base"}: {count:,} records',flush=True)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--edge-windows',type=int,default=1_000_000)
    ap.add_argument('--health-rows',type=int,default=1_000_000)
    ap.add_argument('--stress-rows',type=int,default=20_000)
    ap.add_argument('--cows',type=int,default=240)
    ap.add_argument('--seed',type=int,default=20261014)
    ap.add_argument('--data-dir',default='data')
    a=ap.parse_args()
    if min(a.edge_windows,a.health_rows)<1000 or a.cows<80:ap.error('need >=1000 rows and >=80 simulated cows')
    o=Path(a.data_dir);o.mkdir(parents=True,exist_ok=True)
    generate_motion(o/'synthetic_motion_features_v3.csv',a.edge_windows,a.cows,a.seed)
    generate_health(o/'synthetic_health_v3.csv',a.health_rows,a.cows,a.seed)
    if a.stress_rows:
        generate_motion(o/'synthetic_motion_shift_v3.csv',a.stress_rows,max(80,a.cows//3),a.seed,True)
        generate_health(o/'synthetic_health_shift_v3.csv',a.stress_rows,max(80,a.cows//3),a.seed,True)
    config={'version':'v3','edge_windows':a.edge_windows,'health_rows':a.health_rows,
        'stress_rows':a.stress_rows,'simulated_cows':a.cows,'seed':a.seed,
        'edge_features':EDGE_FEATURES,'cloud_features':HEALTH_FEATURES,
        'data_origin':ORIGIN,
        'warning':'Only synthetic scenarios, not validated representations of real cattle.'}
    (o/'generation_config.json').write_text(json.dumps(config,indent=2))

if __name__=='__main__':main()
