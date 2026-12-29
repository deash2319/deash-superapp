'use client'

import { HouseIcon, MessageCircleIcon, MessageSquareTextIcon, SettingsIcon } from 'lucide-react'
import { AppTabBar } from '@/lib/ui/app-tab-bar'

const LINKS = [
  { href: '/', label: 'Home', Icon: HouseIcon },
  { href: '/ask', label: 'Ask', Icon: MessageCircleIcon },
  { href: '/feedback', label: 'Feedback', Icon: MessageSquareTextIcon },
  { href: '/settings', label: 'Settings', Icon: SettingsIcon },
]

/** The hub's bottom bar on phones. From 1024 px the shared sidebar takes its place (ADR-0021). */
export const HubNav = () => (
  <AppTabBar label="Bar" tabs={LINKS} className="max-w-none bg-card lg:hidden" />
)
