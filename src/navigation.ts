import {
  Activity,
  Bell,
  ClipboardList,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  Settings,
  Wifi,
  Zap,
} from 'lucide-react'
import type { Page } from './types'

export const navGroups: { label: string; items: { name: Page; icon: typeof LayoutDashboard }[] }[] =
  [
    {
      label: 'WORKSPACE',
      items: [
        { name: 'Overview', icon: LayoutDashboard },
        { name: 'Cattle', icon: HeartPulse },
        { name: 'Live Monitoring', icon: Activity },
        { name: 'Activity & Rumination', icon: Leaf },
        { name: 'ML Insights', icon: Zap },
        { name: 'Analytics', icon: ClipboardList },
      ],
    },
    {
      label: 'MANAGEMENT',
      items: [
        { name: 'Alerts', icon: Bell },
        { name: 'Veterinary Notes', icon: FileText },
        { name: 'Devices', icon: Wifi },
        { name: 'Settings', icon: Settings },
      ],
    },
  ]
