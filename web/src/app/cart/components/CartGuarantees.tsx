import { RefreshCw, Ruler, Truck } from 'lucide-react'

const guarantees = [
  {
    icon: Ruler,
    title: 'قياس ومعاينة عند الاستلام',
    text: 'جرب المقاس وافحص خامة القطن ووزنه براحتك مع المندوب قبل دفع ثمن الطلب.',
  },
  {
    icon: Truck,
    title: 'توصيل سريع خلال 24-48 ساعة',
    text: 'شحن فوري داخل القاهرة والجيزة، وخلال يومين لجميع محافظات جمهورية مصر العربية.',
  },
  {
    icon: RefreshCw,
    title: 'استبدال مجاني خلال 14 يوم',
    text: 'المقاس غير مناسب؟ تواصل معنا لتبديل المقاس بسهولة وبدون تعقيد.',
  },
]

export default function CartGuarantees() {
  return (
    <div className="cart-guarantees">
      {guarantees.map(({ icon: Icon, title, text }) => (
        <div className="cart-guarantee" key={title}>
          <span className="cart-guarantee-icon"><Icon size={22} aria-hidden="true" /></span>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
    </div>
  )
}
