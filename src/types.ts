export type Role = 'Admin' | 'Farmer' | 'Veterinarian'
export type Behavior = 'Resting' | 'Walking' | 'Grazing' | 'Ruminating'
export type Cow = {
  id: string
  name: string
  tag: string
  breed: string
  age: string
  collar: string
  status: 'Healthy' | 'Attention' | 'Monitoring'
}
export type Telemetry = {
  time: string
  temperature: number | null
  activity: number
  humidity: number | null
  behavior?: string | null
}
export type Alert = {
  id: string
  cow: string
  title: string
  detail: string
  severity: 'High' | 'Warning' | 'Info'
  time: string
  status: 'Open' | 'Acknowledged' | 'Resolved'
}

export type Page =
  | 'Overview'
  | 'Cattle'
  | 'Live Monitoring'
  | 'Activity & Rumination'
  | 'ML Insights'
  | 'Analytics'
  | 'Alerts'
  | 'Veterinary Notes'
  | 'Devices'
  | 'Settings'
