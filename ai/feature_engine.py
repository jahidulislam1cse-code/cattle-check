"""Cattle Check v3 – transparent features of 50 Hz, 5 s synthetic motion windows.
All accelerations are in g. This feature order is mirrored in edge/BehaviorFeatures.h.
"""
import numpy as np
SAMPLE_RATE_HZ = 50
N_SAMPLES = 250
BASE_FEATURES = ['mag_mean_g','mag_std_g','mag_min_g','mag_max_g',
                 'mag_diff_mean_g','mag_dyn_rms_g','ax_std_g','ay_std_g','az_std_g']
TEMPORAL_FEATURES = ['jerk_rms_g','jerk_spike_fraction','mag_acf_lag16',
                     'mag_acf_lag33','mag_acf_lag50','mag_sign_changes']
EDGE_FEATURES = BASE_FEATURES+TEMPORAL_FEATURES
HEALTH_FEATURES = ['ambient_temp_c','humidity_pct','neck_surface_temp_c',
   'resting_min','walking_min','eating_min','rumination_proxy_min',
   'activity_change_pct','surface_temp_change_c']
ORIGIN = 'SYNTHETIC_DO_NOT_USE_FOR_CLINICAL_DECISIONS'
EDGE_LABELS = ['RESTING','WALKING','EATING','RUMINATING']
HEALTH_LABELS = ['NORMAL','HEAT_LOAD','LOW_ACTIVITY','RESTLESS']

def extract_features(accel):
    """accel: float array [batch, 250, 3] in g -> [batch,15]."""
    assert accel.ndim==3 and accel.shape[1:]==(N_SAMPLES,3)
    mag=np.sqrt(np.sum(accel*accel,axis=2))
    mean=mag.mean(axis=1)
    centered=mag-mean[:,None]
    var=np.mean(centered**2,axis=1)
    d_acc=np.diff(accel,axis=1)
    jerk=np.sqrt(np.sum(d_acc*d_acc,axis=2))
    zc=(centered[:,1:]*centered[:,:-1] < 0).mean(axis=1)
    def autocorr(lag):
        return np.mean(centered[:,:-lag]*centered[:,lag:],axis=1)/(var+1e-8)
    return np.stack([
      mean,mag.std(axis=1),mag.min(axis=1),mag.max(axis=1),
      np.abs(np.diff(mag,axis=1)).mean(axis=1),
      np.sqrt(np.mean((mag-1)**2,axis=1)),
      accel[:,:,0].std(axis=1),accel[:,:,1].std(axis=1),accel[:,:,2].std(axis=1),
      np.sqrt(np.mean(jerk**2,axis=1)),
      (jerk>0.16).mean(axis=1),autocorr(16),autocorr(33),autocorr(50),zc
    ],axis=1).astype(np.float32)
