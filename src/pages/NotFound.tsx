import { MapPin } from 'lucide-react';
import { EmptyState } from '../components/ui/Feedback';
import { ButtonLink } from '../components/ui/Button';
export default function NotFound() {
  return <div className="container-page py-16"><div className="card"><EmptyState icon={<MapPin className="size-8" />} title="This page got lost too" body="We couldn’t find what you were looking for." action={<ButtonLink to="/shelf">Back to the shelf</ButtonLink>} /></div></div>;
}
