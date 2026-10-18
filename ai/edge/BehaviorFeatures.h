// Cattle Check v3: synthetic-only demonstration feature extractor (50 Hz, 250 samples, in g).
// MUST match feature_engine.py feature order and algorithms; no clinical validation.
#pragma once
#include <math.h>
#include <stddef.h>

namespace CattleCheckAI {
class BehaviorWindow {
public:
  static constexpr size_t kSamples = 250;
  static constexpr size_t kFeatures = 15;
  BehaviorWindow() : count_(0) {}
  void clear() { count_ = 0; }
  bool add(float ax_g, float ay_g, float az_g) {
    if (count_ >= kSamples) return true;
    ax_[count_] = ax_g; ay_[count_] = ay_g; az_[count_] = az_g;
    return ++count_ == kSamples;
  }
  bool ready() const { return count_ == kSamples; }
  void extract(float f[kFeatures]) const {
    if (!ready()) return;
    float mag[kSamples];
    float mean=0, magSq=0, minM=INFINITY, maxM=-INFINITY;
    float dynSq=0,diff=0,xsum=0,ysum=0,zsum=0,xsq=0,ysq=0,zsq=0;
    float jerkSq=0,spikes=0;
    for (size_t i=0;i<kSamples;i++) {
      const float x=ax_[i], y=ay_[i], z=az_[i];
      const float m=sqrtf(x*x+y*y+z*z); mag[i]=m;
      mean+=m;magSq+=m*m;dynSq+=(m-1.0f)*(m-1.0f);
      if (m<minM) minM=m;
      if (m>maxM) maxM=m;
      xsum+=x;ysum+=y;zsum+=z;
      xsq+=x*x;ysq+=y*y;zsq+=z*z;
      if(i>0){
        diff+=fabsf(m-mag[i-1]);
        float dx=x-ax_[i-1],dy=y-ay_[i-1],dz=z-az_[i-1];
        float sq=dx*dx+dy*dy+dz*dz;
        jerkSq+=sq;
        if(sq>0.0256f)spikes+=1; // magnitude > 0.16g
      }
    }
    const float inv=1.f/static_cast<float>(kSamples);
    mean*=inv;
    const float variance=fmaxf(0,magSq*inv-mean*mean);
    f[0]=mean;f[1]=sqrtf(variance);f[2]=minM;f[3]=maxM;
    f[4]=diff/(kSamples-1);f[5]=sqrtf(dynSq*inv);
    f[6]=sqrtf(fmaxf(0,xsq*inv-(xsum*inv)*(xsum*inv)));
    f[7]=sqrtf(fmaxf(0,ysq*inv-(ysum*inv)*(ysum*inv)));
    f[8]=sqrtf(fmaxf(0,zsq*inv-(zsum*inv)*(zsum*inv)));
    f[9]=sqrtf(jerkSq/(kSamples-1));
    f[10]=spikes/(kSamples-1);
    const size_t lags[3]={16,33,50};
    for(size_t li=0;li<3;li++){
      const size_t lag=lags[li];float accum=0;
      for(size_t i=0;i<kSamples-lag;i++)
        accum+=(mag[i]-mean)*(mag[i+lag]-mean);
      f[11+li]=(accum/(kSamples-lag))/(variance+1.e-8f);
    }
    float crossings=0;
    for(size_t i=1;i<kSamples;i++)
      if((mag[i]-mean)*(mag[i-1]-mean)<0)crossings+=1;
    f[14]=crossings/(kSamples-1);
  }
private:
  float ax_[kSamples],ay_[kSamples],az_[kSamples];
  size_t count_;
};
} // namespace CattleCheckAI
