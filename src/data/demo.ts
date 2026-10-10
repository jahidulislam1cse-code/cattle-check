import type { Alert, Cow, Telemetry } from '../types'

export const sampleCattle: Cow[] = [
  {
    id: 'cow-001',
    name: 'Daisy',
    tag: 'ULAB-001',
    breed: 'Holstein Friesian',
    age: '4 years',
    collar: 'CC-001',
    status: 'Healthy',
  },
  {
    id: 'cow-002',
    name: 'Clover',
    tag: 'ULAB-002',
    breed: 'Sahiwal cross',
    age: '3 years',
    collar: 'CC-002',
    status: 'Attention',
  },
  {
    id: 'cow-003',
    name: 'Maple',
    tag: 'ULAB-003',
    breed: 'Red Chittagong',
    age: '5 years',
    collar: 'CC-003',
    status: 'Monitoring',
  },
]

export const sampleTelemetry: Telemetry[] = Array.from({ length: 24 }, (_, index) => {
  const hour = (index + 1) % 24
  return {
    time: `${String(hour).padStart(2, '0')}:00`,
    temperature: Number((25.3 + Math.sin(index / 3.1) * 1.8 + (index > 17 ? 0.8 : 0)).toFixed(1)),
    activity: Math.round(30 + Math.sin(index * 0.77) * 23 + (index % 7 === 4 ? 22 : 0)),
    humidity: Math.round(62 + Math.sin(index / 4) * 9),
  }
})

export const sampleAlerts: Alert[] = [
  {
    id: 'alert-1',
    cow: 'Clover',
    title: 'Activity below daily baseline',
    detail: 'Research indicator · 18% below the 7-day average',
    severity: 'Warning',
    time: '12 min ago',
    status: 'Open',
  },
  {
    id: 'alert-2',
    cow: 'Daisy',
    title: 'Collar connection restored',
    detail: 'Buffered telemetry received · 4 records',
    severity: 'Info',
    time: '1 hr ago',
    status: 'Acknowledged',
  },
  {
    id: 'alert-3',
    cow: 'Maple',
    title: 'Sensor data needs review',
    detail: 'Ambient humidity reading is unavailable',
    severity: 'Warning',
    time: '3 hr ago',
    status: 'Open',
  },
]

export const behaviorMix = [
  { label: 'Resting', value: 42, color: '#8aa2b4' },
  { label: 'Grazing', value: 31, color: '#4b9b82' },
  { label: 'Walking', value: 18, color: '#7196d4' },
  { label: 'Ruminating', value: 9, color: '#d3a64e' },
]
