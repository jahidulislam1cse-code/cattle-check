import {
  Activity,
  Bell,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Wifi,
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
      ],
    },
    {
      label: 'MANAGEMENT',
      items: [
        { name: 'Alerts', icon: Bell },
        { name: 'Veterinary Notes', icon: FileText },
        { name: 'Devices', icon: Wifi },
        { name: 'Team', icon: ShieldCheck },
        { name: 'Settings', icon: Settings },
      ],
    },
  ]
