'use client';
import { KioskApp } from '../_components/KioskApp';
import { kioskFetch, type StartedSession } from '@/lib/kiosk/api';
import type { BoothCredentials } from '@/lib/kiosk/sessionStore';
import { DEMO_BOOTH } from '@/lib/demo';

const startDemo = () => kioskFetch<{ booth: BoothCredentials; session: StartedSession }>('/api/kiosk/demo-session', null, { method: 'POST' });

export function DemoKiosk() {
  return <KioskApp mode={{ kind: 'demo', booth: DEMO_BOOTH, startDemo }} />;
}
