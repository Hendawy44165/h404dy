/**
 * Order confirmation route (server component).
 * Resolves and decodes the dynamic order id, then renders the client confirmation view.
 */
import OrderConfirmation from './components/OrderConfirmation'

/**
 * Server page that reads the order id from route params.
 * @param params - Route params promise containing the encoded order id.
 * @returns The client order confirmation component for the decoded id.
 */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <OrderConfirmation orderId={decodeURIComponent(id)} />
}
