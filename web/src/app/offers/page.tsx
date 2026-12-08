import { redirect } from 'next/navigation';
import { DEFAULT_OFFER_ID } from '@/lib/offers';

export default function OffersIndexPage() {
    redirect(`/offers/${DEFAULT_OFFER_ID}`);
}
