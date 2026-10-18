/*
 * Cattle Check 2.0 - XIAO ESP32-S3
 * Preserves D4/D5 I2C, D1 DS18B20, D3/D8/D9/D10 microSD wiring.
 * No GPS/GSM. Battery hardware is independent of firmware; test on USB-C.
 * AI v3.1 extraction is INCLUDED, but prediction is enabled ONLY when the
 * real exported model.h from the matching v3.1 Colab training is present.
 * All AI results are SYNTHETIC DEMO labels, NOT veterinary diagnoses.
 */
#include <Arduino.h>
#include <esp_system.h>
#include <Wire.h>
#include <SPI.h>
#include <SD.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <math.h>
#include <ArduinoJson.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_BME280.h>
#include <Adafruit_Sensor.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <MAX30105.h>
#include <heartRate.h>
#include "CattleCheckConfig.h"
#include "BehaviorFeatures.h"

#if __has_include("model.h")
  #include "model.h"
  #define CC_HAS_AI_MODEL 1
  static_assert(CattleCheckAI::kModelFeatures == CattleCheckAI::BehaviorWindow::kFeatures,
                "The AI model must match the 15-feature v3.1 extractor");
#else
  #define CC_HAS_AI_MODEL 0
#endif

static const char * const TELEMETRY_FILE = "/telemetry.jsonl";
static const char * const FEATURES_FILE = "/behavior_features.csv";
static const char * const CURSOR_FILE = "/upload_offset.txt";
static constexpr uint8_t HEART_AVG_SIZE = 4;
static constexpr float METERS_PER_G = 9.80665f;

Adafruit_SSD1306 oled(OLED_WIDTH, OLED_HEIGHT, &Wire, -1);
Adafruit_MPU6050 mpu;
Adafruit_BME280 bme;
OneWire ow(PIN_ONEWIRE);
DallasTemperature ds(&ow);
MAX30105 optical;
CattleCheckAI::BehaviorWindow aiBuffer;
SPIClass &sdBus = SPI;

bool hasMPU=false,hasBME=false,hasDS=false,hasOptical=false,hasOLED=false,hasSD=false;
bool dsPending=false, wifiWasConnected=false, ntpConfigured=false;
uint32_t dsStarted=0, lastDsRequest=0, lastBme=0, lastOled=0;
uint32_t lastReport=0,lastSensorRetry=0,lastCloudPoll=0,lastWiFiAttempt=0;
uint32_t nextImuUs=0, lastImuRealUs=0, seq=0, lastMotionWindow=0;
uint32_t bootId=0;
uint32_t droppedAiWindows=0, uploadOffset=0, featureWindowId=0;
uint32_t behaviorSeconds[4]={0,0,0,0}; // RESTING, WALKING, EATING, RUMINATING
bool featureLogPending=false;
int lastHTTP=0;

struct SensorValues {
  float ax=NAN,ay=NAN,az=NAN,gx=NAN,gy=NAN,gz=NAN;
  float ambient=NAN,humidity=NAN,pressure=NAN,neck=NAN;
  uint32_t ir=0;
  float bpm=NAN;
  bool pulseSignal=false;
  float dynamicRms=NAN,gyroRms=NAN;
  uint16_t samples=0;
  const char *motion="UNKNOWN";
  const char *behavior="UNKNOWN";
  float behaviorScore=NAN;
  bool behaviorWindowValid=false;
  float features[CattleCheckAI::BehaviorWindow::kFeatures]={0};
} v;

float gravitySmooth=NAN, dynamicSum=0, gyroSum=0;
uint16_t motionCount=0;
uint8_t beatRates[HEART_AVG_SIZE]={0},rateN=0,rateAt=0;
uint32_t lastBeat=0;

bool i2cAlive(uint8_t address) {
  Wire.beginTransmission(address);
  return Wire.endTransmission()==0;
}
void scanI2C() {
  Serial.println("[I2C] Scan: ");
  uint8_t found=0;
  for(uint8_t a=8;a<120;++a) {
    if(i2cAlive(a)) {Serial.printf("[I2C] 0x%02X\n",a);++found;}
  }
  if(!found) Serial.println("[I2C] No devices; verify D4/D5/3V3/GND");
}

void beginMPU() {
  if(hasMPU)return;
  if(i2cAlive(0x68) && mpu.begin(0x68,&Wire))hasMPU=true;
  else if(i2cAlive(0x69) && mpu.begin(0x69,&Wire))hasMPU=true;
  if(hasMPU){
    mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
    mpu.setGyroRange(MPU6050_RANGE_500_DEG);
    mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
  }
  Serial.printf("[MPU6050] %s\n",hasMPU?"OK":"NOT FOUND");
}
void beginBME(){
  if(hasBME)return;
  if(i2cAlive(0x76) && bme.begin(0x76,&Wire))hasBME=true;
  else if(i2cAlive(0x77) && bme.begin(0x77,&Wire))hasBME=true;
  Serial.printf("[BME280] %s\n",hasBME?"OK":"NOT FOUND (is it BMP280?)");
}
void beginOLED(){
  if(hasOLED)return;
  // SSD1306.begin() alone does NOT prove a physical display is attached.
  if(i2cAlive(OLED_I2C_ADDRESS)){
    hasOLED=oled.begin(SSD1306_SWITCHCAPVCC,OLED_I2C_ADDRESS,true,false);
  }
  Serial.printf("[OLED] %s\n",hasOLED?"OK":"NOT FOUND");
}
void beginDS(){
  if(hasDS)return;
  ds.begin(); hasDS=(ds.getDeviceCount()>0);
  if(hasDS){ds.setResolution(12);ds.setWaitForConversion(false);dsPending=false;lastDsRequest=0;}
  Serial.printf("[DS18B20] %s\n",hasDS?"OK":"NOT FOUND (4.7k DATA pull-up?)");
}
void beginOptical(){
  if(hasOptical)return;
  if(i2cAlive(0x57) && optical.begin(Wire,I2C_SPEED_STANDARD)){
    hasOptical=true;
    optical.setup(0x1F,1,2,100,411,4096);
    optical.setPulseAmplitudeRed(0x0C);
    optical.setPulseAmplitudeIR(0x1F);
    optical.setPulseAmplitudeGreen(0);
  }
  Serial.printf("[MAX30102] %s\n",hasOptical?"OK":"NOT FOUND");
}
void trySensors(){
  beginOLED();beginMPU();beginBME();beginDS();beginOptical();
}

void resetAIWindow(){
  aiBuffer.clear();
  v.behaviorWindowValid=false;
  v.behavior="UNKNOWN";
  v.behaviorScore=NAN;
}
void finishMotion(){
  if(motionCount>=20){
    v.dynamicRms=sqrtf(dynamicSum/motionCount);
    v.gyroRms=sqrtf(gyroSum/motionCount);
    v.samples=motionCount;
    v.motion= v.dynamicRms < MOTION_STILL_RMS ? "STILL" :
              (v.dynamicRms<MOTION_ACTIVE_RMS ? "LOW_MOTION":"HIGH_MOTION");
  } else {
    v.dynamicRms=NAN;v.gyroRms=NAN;v.samples=motionCount;v.motion="UNKNOWN";
  }
  dynamicSum=gyroSum=0;motionCount=0;
}
void sampleIMU(){
  if(!hasMPU)return;
  sensors_event_t a,g,t;
  if(!mpu.getEvent(&a,&g,&t)){
    ++droppedAiWindows;resetAIWindow();return;
  }
  v.ax=a.acceleration.x;v.ay=a.acceleration.y;v.az=a.acceleration.z;
  v.gx=g.gyro.x;v.gy=g.gyro.y;v.gz=g.gyro.z;
  if(!isfinite(v.ax)||!isfinite(v.ay)||!isfinite(v.az)||
     !isfinite(v.gx)||!isfinite(v.gy)||!isfinite(v.gz)){
    resetAIWindow();++droppedAiWindows;return;
  }
  const float m=sqrtf(v.ax*v.ax+v.ay*v.ay+v.az*v.az);
  if(!isfinite(gravitySmooth))gravitySmooth=m;
  gravitySmooth=.98f*gravitySmooth+.02f*m;
  const float diff=m-gravitySmooth;
  dynamicSum+=diff*diff;
  gyroSum+=v.gx*v.gx+v.gy*v.gy+v.gz*v.gz;
  if(motionCount<UINT16_MAX)++motionCount;
  if(aiBuffer.add(v.ax/METERS_PER_G,v.ay/METERS_PER_G,v.az/METERS_PER_G)){
    aiBuffer.extract(v.features);
    v.behaviorWindowValid=true;
    ++featureWindowId;
    featureLogPending=true; // Queue this completed 5s feature window for SD CSV.
#if CC_HAS_AI_MODEL
    const auto result=CattleCheckAI::predictBehaviorDetailed(v.features);
    v.behavior=result.label;
    const char* labels[]={"RESTING","WALKING","EATING","RUMINATING"};
    for(int i=0;i<4;++i)if(strcmp(result.label,labels[i])==0)behaviorSeconds[i]+=5;
    v.behaviorScore=result.voteFraction;  // -1 means not calibrated
#else
    v.behavior="UNKNOWN";v.behaviorScore=NAN;
#endif
    aiBuffer.clear();
  }
}

void sampleBME(){
  if(!hasBME)return;
  v.ambient=bme.readTemperature();v.humidity=bme.readHumidity();
  v.pressure=bme.readPressure()/100.0f;
}
void serviceDS(uint32_t now){
  if(!hasDS)return;
  if(dsPending && (uint32_t)(now-dsStarted)>=800){
    float c=ds.getTempCByIndex(0);
    v.neck=(c==DEVICE_DISCONNECTED_C || c < -50 || c>125)?NAN:c;
    dsPending=false;
  }
  if(!dsPending && (lastDsRequest==0 || (uint32_t)(now-lastDsRequest)>=DS_PERIOD_MS)){
    ds.requestTemperatures();dsPending=true;dsStarted=lastDsRequest=now;
  }
}
void resetPulse(){rateN=rateAt=0;lastBeat=0;v.bpm=NAN;}
void samplePulse(){
  if(!hasOptical)return;
  optical.check();
  while(optical.available()){
    v.ir=optical.getFIFOIR(); optical.nextSample();
    if(v.ir<PULSE_MIN_IR){v.pulseSignal=false;resetPulse();continue;}
    v.pulseSignal=true;
    uint32_t now=millis();
    if(checkForBeat((int32_t)v.ir)){
      if(lastBeat){
        uint32_t delta=now-lastBeat;
        float candidate=delta?60000.0f/delta:0;
        if(candidate>=25 && candidate<=180){
          beatRates[rateAt]=(uint8_t)lroundf(candidate);
          rateAt=(rateAt+1)%HEART_AVG_SIZE;
          if(rateN<HEART_AVG_SIZE)++rateN;
          if(rateN>=3){uint16_t s=0;for(uint8_t k=0;k<rateN;k++)s+=beatRates[k];v.bpm=(float)s/rateN;}
        }
      }
      lastBeat=now;
    }
  }
  if(lastBeat && millis()-lastBeat>7000)resetPulse();
}

void connectWiFi(){
  if(WIFI_SSID[0]=='\0')return;
  Serial.println("[WiFi] Connecting...");
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID,WIFI_PASSWORD);
  lastWiFiAttempt=millis();
}
void serviceWiFi(uint32_t now){
  if(WIFI_SSID[0]=='\0')return;
  const bool connected=WiFi.status()==WL_CONNECTED;
  if(connected){
    if(!wifiWasConnected){
      wifiWasConnected=true;
      Serial.print("[WiFi] Connected, IP: ");Serial.println(WiFi.localIP());
    }
    if(!ntpConfigured){configTime(0,0,"pool.ntp.org","time.google.com");ntpConfigured=true;}
  } else {
    if(wifiWasConnected)Serial.println("[WiFi] Disconnected");
    wifiWasConnected=false;ntpConfigured=false;
    if((uint32_t)(now-lastWiFiAttempt) >= WIFI_RETRY_MS){
      // Let a pending WiFi attempt time out before starting a fresh one.
      WiFi.disconnect(false);
      connectWiFi();
    }
  }
}

void addNumber(JsonObject obj,const char *key,float value){if(isfinite(value))obj[key]=value;else obj[key]=nullptr;}
String makePayload(){
  JsonDocument doc; // ArduinoJson 7.x
  doc["schema_version"]=1;   // Backwards compatible with firmware v1
  doc["firmware_version"]="2.0";
  doc["device_id"]=DEVICE_ID;
  doc["boot_id"]=bootId; // Combine with sequence for backend deduplication
  doc["sequence"]=++seq;
  doc["uptime_ms"]=millis();
  time_t epoch=time(nullptr);
  if(epoch>=1700000000)doc["timestamp_unix"]=(int64_t)epoch;
  else doc["timestamp_unix"]=nullptr;
  JsonObject s=doc["sensors"].to<JsonObject>();
  addNumber(s,"ambient_temperature_c",v.ambient);
  addNumber(s,"ambient_humidity_pct",v.humidity);
  addNumber(s,"ambient_pressure_hpa",v.pressure);
  addNumber(s,"collar_temperature_c",v.neck);
  JsonObject imu=s["imu"].to<JsonObject>();
  addNumber(imu,"ax_ms2",v.ax);addNumber(imu,"ay_ms2",v.ay);addNumber(imu,"az_ms2",v.az);
  addNumber(imu,"gx_rads",v.gx);addNumber(imu,"gy_rads",v.gy);addNumber(imu,"gz_rads",v.gz);
  JsonObject op=s["optical_pulse"].to<JsonObject>();
  if(hasOptical)op["ir_raw"]=v.ir;else op["ir_raw"]=nullptr;
  op["signal_present"]=hasOptical && v.pulseSignal;
  addNumber(op,"bpm_estimate",v.bpm);
  op["validated_for_cattle"]=false;
  JsonObject m=doc["movement"].to<JsonObject>();
  addNumber(m,"dynamic_accel_rms_ms2",v.dynamicRms);
  addNumber(m,"gyro_rms_rads",v.gyroRms);
  m["samples"]=v.samples;
  m["activity"]=v.motion;
  m["model"]="heuristic-v1";
  JsonObject ai=doc["behavior_ai"].to<JsonObject>();
  ai["model_loaded"]=(bool)CC_HAS_AI_MODEL;
  ai["model_version"]="v3.1-15-feature-synthetic";
  ai["window_samples"]=v.behaviorWindowValid?250:0;
  ai["sampling_hz_target"]=50;
  ai["valid_window"]=(bool)v.behaviorWindowValid;
  ai["label"]=v.behaviorWindowValid && CC_HAS_AI_MODEL ? v.behavior : nullptr;
  if(v.behaviorWindowValid && CC_HAS_AI_MODEL && isfinite(v.behaviorScore) && v.behaviorScore>=0.0f)
    ai["vote_fraction_unvalidated"]=v.behaviorScore;
  else ai["vote_fraction_unvalidated"]=nullptr;
  ai["clinical_use"]=false;
  ai["training_data"]="SYNTHETIC_ONLY";
  ai["dropped_windows"]=droppedAiWindows;
  JsonObject durations=ai["observed_seconds"].to<JsonObject>();
  const char* labels[]={"RESTING","WALKING","EATING","RUMINATING"};
  for(int i=0;i<4;++i){durations[labels[i]]=behaviorSeconds[i];behaviorSeconds[i]=0;}
  JsonArray features=ai["features_v3_1"].to<JsonArray>();
  if(v.behaviorWindowValid){for(size_t i=0;i<CattleCheckAI::BehaviorWindow::kFeatures;++i)features.add(v.features[i]);}
  JsonObject st=doc["status"].to<JsonObject>();
  st["mpu6050"]=hasMPU;st["bme280"]=hasBME;st["ds18b20"]=hasDS;
  st["max30102"]=hasOptical;st["oled"]=hasOLED;st["micro_sd"]=hasSD;
  st["wifi_connected"]=(WiFi.status()==WL_CONNECTED);
  st["rssi_dbm"]=(WiFi.status()==WL_CONNECTED)?WiFi.RSSI():0;
  String out;serializeJson(doc,out);return out;
}

void showOLED(){
  if(!hasOLED)return;
  oled.clearDisplay();oled.setTextSize(1);oled.setTextColor(SSD1306_WHITE);
  oled.setCursor(0,0);oled.print("CATTLE CHECK 2.0");
  oled.setCursor(0,10);oled.print("WiFi:");oled.print(WiFi.status()==WL_CONNECTED?"OK":"--");
  oled.print(" SD:");oled.print(hasSD?"OK":"--");
  oled.setCursor(0,20);oled.print("Air:");
  if(isfinite(v.ambient))oled.print(v.ambient,1);else oled.print("--");
  oled.print("C RH:");if(isfinite(v.humidity))oled.print(v.humidity,0);else oled.print("--");oled.print("%");
  oled.setCursor(0,30);oled.print("Neck:");if(isfinite(v.neck))oled.print(v.neck,1);else oled.print("--");oled.print("C");
  oled.setCursor(0,40);oled.print("Motion:");oled.print(v.motion);
  oled.setCursor(0,50);oled.print("AI:");oled.print(CC_HAS_AI_MODEL?v.behavior:"NO MODEL");
  oled.display();
}

void sdInit(){
  if(!SD_ENABLED)return;
  // Existing hardware D3/D8/D9/D10 pins: no reassignment.
  sdBus.begin(PIN_SD_SCK,PIN_SD_MISO,PIN_SD_MOSI,PIN_SD_CS);
  hasSD=SD.begin(PIN_SD_CS,sdBus,SD_SPI_HZ);
  Serial.printf("[SD] %s\n",hasSD?"READY":"NOT FOUND / CHECK CARD AND ADAPTER VOLTAGE");
  if(!hasSD)return;
  File file=SD.open(CURSOR_FILE,FILE_READ);
  if(file){
    String value=file.readStringUntil('\n');file.close();
    uint32_t pos=(uint32_t)value.toInt();
    File log=SD.open(TELEMETRY_FILE,FILE_READ);
    uint32_t size=log?(uint32_t)log.size():0;
    if(log)log.close();
    uploadOffset=pos<=size?pos:0;
  }
  Serial.printf("[SD] Upload cursor: %lu\n",(unsigned long)uploadOffset);
}
void sdSaveFeatureWindow(){
  if(!featureLogPending)return;
  featureLogPending=false;
  if(!hasSD)return;
  const bool first=!SD.exists(FEATURES_FILE);
  File csv=SD.open(FEATURES_FILE,FILE_APPEND);
  if(!csv){Serial.println("[SD] Feature CSV open failed");return;}
  if(first){
    csv.print("timestamp_unix,device_id,boot_id,window_id,label");
    const char* names[]={"mag_mean_g","mag_std_g","mag_min_g","mag_max_g",
      "mag_diff_mean_g","mag_dyn_rms_g","ax_std_g","ay_std_g","az_std_g",
      "jerk_rms_g","jerk_spike_fraction","mag_acf_lag16","mag_acf_lag33",
      "mag_acf_lag50","mag_sign_changes"};
    for(const char* n:names){csv.print(',');csv.print(n);}
    csv.println(",data_origin");
  }
  const time_t t=time(nullptr);
  if(t>=1700000000)csv.print((unsigned long)t);
  csv.print(',');csv.print(DEVICE_ID);csv.print(',');csv.print(bootId);
  csv.print(',');csv.print(featureWindowId);csv.print(",UNLABELED");
  for(size_t i=0;i<CattleCheckAI::BehaviorWindow::kFeatures;++i){
    csv.print(',');csv.print(v.features[i],7);
  }
  csv.println(",REAL_UNLABELED");
  csv.close();
}

bool sdAppend(const String &line){
  if(!hasSD)return false;
  File file=SD.open(TELEMETRY_FILE,FILE_APPEND);
  if(!file){Serial.println("[SD] Open append failed");hasSD=false;return false;}
  size_t wrote=file.println(line);
  file.close();
  if(wrote!=line.length()+2 && wrote!=line.length()+1){
    Serial.println("[SD] Short write");hasSD=false;return false;
  }
  return true;
}
bool updateCursor(uint32_t value){
  // Only advance the cursor after a confirmed server 2xx response.
  if(!SD.remove(CURSOR_FILE) && SD.exists(CURSOR_FILE))return false;
  File file=SD.open(CURSOR_FILE,FILE_WRITE);
  if(!file)return false;
  const size_t n=file.println(value);file.close();
  if(n==0)return false;
  uploadOffset=value;
  return true;
}

bool cloudReady(){
  if(!CLOUD_ENABLED || WIFI_SSID[0]=='\0' || WiFi.status()!=WL_CONNECTED)return false;
  if(strncmp(CLOUD_ENDPOINT,"https://",8)!=0 || DEVICE_API_KEY[0]=='\0' || TLS_ROOT_CA_PEM[0]=='\0')return false;
  return time(nullptr)>=1700000000;
}
bool sendCloud(const String &line){
  if(!cloudReady())return false;
  WiFiClientSecure client;client.setCACert(TLS_ROOT_CA_PEM);
  HTTPClient http;http.setTimeout(3000);
  if(!http.begin(client,CLOUD_ENDPOINT))return false;
  http.addHeader("Content-Type","application/json");
  http.addHeader("X-Device-ID",DEVICE_ID);
  http.addHeader("Authorization",String("Bearer ")+DEVICE_API_KEY);
  lastHTTP=http.POST(line);
  http.end();
  Serial.printf("[Cloud] HTTP %d\n",lastHTTP);
  return lastHTTP>=200 && lastHTTP<300;
}
void uploadOneFromSD(){
  if(!hasSD||!cloudReady())return;
  File file=SD.open(TELEMETRY_FILE,FILE_READ);
  if(!file)return;
  const uint32_t fileSize=file.size();
  if(uploadOffset>=fileSize){file.close();return;}
  if(!file.seek(uploadOffset)){file.close();return;}
  // Do not transmit or advance through a partial final record.
  String payload=file.readStringUntil('\n');
  uint32_t nextOffset=file.position();
  // readStringUntil also returns on EOF; require a real trailing newline.
  bool newlinePresent=false;
  if(nextOffset>uploadOffset && nextOffset<=fileSize && file.seek(nextOffset-1))
    newlinePresent=(file.read()=='\n');
  file.close();
  payload.trim();
  if(!newlinePresent || payload.length()<2 || payload.length()>4096)return;
  if(sendCloud(payload)){
    if(!updateCursor(nextOffset))Serial.println("[SD] Cursor save failed: possible replay after reset");
  }
}

void setup(){
  Serial.begin(115200);delay(350);
  bootId=esp_random();
  Serial.println("\n=== Cattle Check 2.0 ===");
  Serial.print("Device: ");Serial.println(DEVICE_ID);
  Serial.printf("[AI] v3.1 feature extractor: YES, trained model: %s\n",CC_HAS_AI_MODEL?"PRESENT (SYNTHETIC ONLY)":"NOT INSTALLED");
  Wire.begin(PIN_I2C_SDA,PIN_I2C_SCL);
  Wire.setClock(I2C_HZ);
  scanI2C(); trySensors(); sdInit();connectWiFi();
  const uint32_t now=millis();lastReport=lastBme=lastOled=lastSensorRetry=lastCloudPoll=lastMotionWindow=now;
  nextImuUs=micros()+IMU_PERIOD_US;
  Serial.println("[Ready] Serial JSON + optional SD JSONL, WiFi upload disabled by default.");
}
void loop(){
  const uint32_t us=micros();
  if((int32_t)(us-nextImuUs)>=0){
    // Prevent catching up by generating fake samples when other IO blocks.
    if(hasMPU && lastImuRealUs && (uint32_t)(us-lastImuRealUs)>40000){
      if(!aiBuffer.ready()){resetAIWindow();++droppedAiWindows;}
    }
    lastImuRealUs=us;
    nextImuUs=us+IMU_PERIOD_US;
    sampleIMU();
  }
  uint32_t now=millis();
  sdSaveFeatureWindow();
  samplePulse();
  if((uint32_t)(now-lastBme)>=BME_PERIOD_MS){lastBme=now;sampleBME();}
  serviceDS(now);serviceWiFi(now);
  if((uint32_t)(now-lastSensorRetry)>=SENSOR_RETRY_MS){lastSensorRetry=now;trySensors();}
  if((uint32_t)(now-lastOled)>=OLED_PERIOD_MS){lastOled=now;showOLED();}
  if((uint32_t)(now-lastMotionWindow)>=5000){lastMotionWindow=now;finishMotion();}
  if((uint32_t)(now-lastReport)>=REPORT_PERIOD_MS){
    lastReport=now;
    String payload=makePayload();Serial.println(payload);
    bool saved=sdAppend(payload);
    if(hasSD && !saved)Serial.println("[SD] Telemetry not saved");
    // Without an SD card, send live data only (no offline buffering).
    if(!hasSD && CLOUD_ENABLED && cloudReady())sendCloud(payload);
  }
  if((uint32_t)(now-lastCloudPoll)>=CLOUD_POLL_MS){
    lastCloudPoll=now;
    if(hasSD)uploadOneFromSD(); // backlog persists across disconnect/reboot
  }
  delay(1);
}
