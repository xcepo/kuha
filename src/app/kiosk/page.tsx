import { KioskApp } from './_components/KioskApp';

export const metadata = { title: 'Kuha kiosk', robots: { index: false } };

export default function KioskPage() {
  return <KioskApp mode={{ kind: 'booth' }} />;
}
