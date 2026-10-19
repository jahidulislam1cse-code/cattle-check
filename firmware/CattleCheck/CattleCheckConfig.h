#pragma once
// Cattle Check firmware v2.0 - change settings, not existing wiring.
// Never commit real WiFi password, per-device token, or Firebase credentials.
static const char DEVICE_ID[] = "cattle-check-001";
static const char WIFI_SSID[] = "";
static const char WIFI_PASSWORD[] = "";

// Cloud telemetry uses your OWN authenticated Bun/Hono POST route, not the
// AI cloud /api/predict endpoint (which needs an HOURLY aggregated payload).
static constexpr bool CLOUD_ENABLED = false;
static const char CLOUD_ENDPOINT[] = "https://YOUR-BACKEND.example/api/v1/device/telemetry";
static const char DEVICE_API_KEY[] = "";
// Public CA certificate for TLS server verification (never a private key).
static const char TLS_ROOT_CA_PEM[] = "";

// Default supports the standard 128 x 64, 4-pin I2C SSD1306 OLED.
static constexpr int OLED_WIDTH = 128;
static constexpr int OLED_HEIGHT = 64;
static constexpr uint8_t OLED_I2C_ADDRESS = 0x3C;

// GPIOs correspond exactly to user's completed wiring.
static constexpr int PIN_I2C_SDA = 5;     // D4
static constexpr int PIN_I2C_SCL = 6;     // D5
static constexpr int PIN_ONEWIRE = 2;     // D1, DS18B20 (+4.7k to 3V3)
static constexpr int PIN_SD_CS = 4;       // D3
static constexpr int PIN_SD_SCK = 7;      // D8
static constexpr int PIN_SD_MISO = 8;     // D9
static constexpr int PIN_SD_MOSI = 9;     // D10

static constexpr bool SD_ENABLED = true;
static constexpr uint32_t SD_SPI_HZ = 4000000; // start conservatively
static constexpr uint32_t I2C_HZ = 100000;    // stability with 4 modules on shared bus
static constexpr uint32_t IMU_PERIOD_US = 20000; // 50 Hz
static constexpr uint32_t BME_PERIOD_MS = 2000;
static constexpr uint32_t DS_PERIOD_MS = 5000;
static constexpr uint32_t OLED_PERIOD_MS = 1000;
static constexpr uint32_t REPORT_PERIOD_MS = 10000;
static constexpr uint32_t SENSOR_RETRY_MS = 30000;
static constexpr uint32_t WIFI_RETRY_MS = 30000;
static constexpr uint32_t CLOUD_POLL_MS = 4000;
static constexpr uint32_t PULSE_MIN_IR = 50000; // NOT validated for cattle
static constexpr float MOTION_STILL_RMS = 0.25f;  // purely heuristic, m/s²
static constexpr float MOTION_ACTIVE_RMS = 1.25f; // purely heuristic, m/s²
