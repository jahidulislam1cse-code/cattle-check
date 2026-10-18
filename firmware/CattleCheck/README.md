# Cattle Check ESP32-S3 firmware

Open `CattleCheck.ino` with the XIAO ESP32-S3 board selected. Install ESP32 Arduino core, ArduinoJson **7.x**, Adafruit GFX, SSD1306, MPU6050, BME280 and Unified Sensor, OneWire, DallasTemperature, and SparkFun MAX3010x Sensor Library (`MAX30105.h`, `heartRate.h`). WiFi, HTTPS, SPI and SD come from the ESP32 core.

Wiring is preserved in `CattleCheckConfig.h`: I2C SDA D4/GPIO5, SCL D5/GPIO6; DS18B20 D1/GPIO2 with 4.7k pull-up to 3V3; SD CS D3/GPIO4, SCK D8/GPIO7, MISO D9/GPIO8, MOSI D10/GPIO9. SSD1306 defaults to 128×64, address 0x3C. Verify sensor power and SD logic levels on the actual hardware.

## Connect to the dashboard

1. Register a collar on the Devices page and copy its ID and one-time credential.
2. Set `DEVICE_ID`, `DEVICE_API_KEY`, WiFi settings, `CLOUD_ENDPOINT=https://your-domain/api/v1/device/telemetry`, trusted `TLS_ROOT_CA_PEM`, and `CLOUD_ENABLED=true` in `CattleCheckConfig.h`. Keep this private configuration out of shared exports. Previously embedded WiFi credentials were removed.
3. Compile and flash. Uploads use `X-Device-ID` and `Authorization: Bearer <credential>`. TLS certificate verification and NTP are required. No Firebase or model service secrets belong on the collar.

The backend accepts the actual snake_case payload emitted by `makePayload()`, preserves it in the telemetry record's `firmware` field, and maps measurements into the existing dashboard schema. Numeric `boot_id` is normalized to a stable eight-digit hexadecimal session ID. Firmware ID must match the registered header ID. Existing camelCase collars remain supported.

Sensor failures remain JSON null. `dynamic_accel_rms_ms2` is motion intensity in m/s²; heuristic activity is kept separately from AI behavior. Optical BPM is an unvalidated estimate, never a veterinary vital sign. EATING maps to dashboard grazing. Model vote fractions remain raw diagnostics and are not calibrated confidence. No battery reading is invented.

microSD retains telemetry JSONL, the upload cursor, and real unlabeled feature CSVs. Confirmed 2xx uploads advance the cursor; retries are deduplicated by device, boot ID and sequence. OLED, sensor retries, asynchronous DS18B20 conversion and feature collection remain supported. Old SD records lacking observed behavior durations can upload, but cannot supply hourly cloud inference.

## Replace firmware or models

Keep this directory as the sketch: `CattleCheck.ino`, private `CattleCheckConfig.h`, `BehaviorFeatures.h`, `model.h`, and this README. Paste a new matching `model.h` and `BehaviorFeatures.h` together. The supplied model is a 15-feature, 520-tree LightGBM synthetic-data export; no Python edge artifact or matching metrics were supplied for independent prediction parity. Removing `model.h` disables prediction without inventing labels.

Firmware updates must retain upload authentication, the JSON contract, and `behavior_ai.observed_seconds` counters. These counters record actual classified five-second windows since the previous report, including windows completed between reports. Missing/disrupted IMU windows never receive durations. The cloud predictor needs 59–60 measured minutes per hour for two consecutive complete hours; network/SD blocking may prevent that coverage. The existing scheduler is not deterministic acquisition; measure actual 50 Hz coverage before field use.

Do not overwrite this integration with older exported standalone examples. Recheck the backend schema and regression tests after pasting a new firmware revision. Cloud models go in `ai/cloud/models/`, not on the ESP32.

## Verification limits

The feature extractor and included model compile and execute with native g++. This is not an ESP32 board build or physical sensor test. Arduino CLI/core and hardware were unavailable here; actual board RAM/flash use, TLS connectivity, SD replay, sampling cadence, sensor accuracy and real-cattle model quality still require verification.

With the libraries installed:

```sh
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 firmware/CattleCheck
```
