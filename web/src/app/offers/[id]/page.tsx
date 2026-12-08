import { notFound } from 'next/navigation';
import { getOfferById } from '@/lib/offers';
import OfferLanding from '../components/OfferLanding';

interface OfferPageProps {
    params: Promise<{ id: string }>;
}

export default async function OfferPage({ params }: OfferPageProps) {
    const { id } = await params;
    const offer = getOfferById(id);

    if (!offer) {
        notFound();
    }

    return <OfferLanding offer={offer} />;
}
