/**
 * Shared offer bundle definitions for the homepage offers grid and the
 * dedicated `/offers/[id]` landing pages.
 */

export const OFFER_SIZES = ['S', 'M', 'L', 'XL'] as const;

export type OfferSize = (typeof OFFER_SIZES)[number];

export interface OfferComponent {
    productId: string;
    colorName: string;
    nameAr: string;
    noteAr: string;
    image: string;
    imageAlt: string;
    heightPx: number;
    quantity: number;
}

export interface OfferBundle {
    id: string;
    tag: string;
    badgeLabel: string;
    savings: string;
    savingsAmount: string;
    title: string;
    shortTitle: string;
    heroHeadline: string;
    heroDescription: string;
    description: string;
    price: string;
    originalPrice: string;
    cta: string;
    popular: boolean;
    components: OfferComponent[];
}

export const OFFER_BUNDLES: OfferBundle[] = [
    {
        id: 'duo-basic',
        tag: 'حزمة الديو الأساسية',
        badgeLabel: 'باك 2 هودي · وفّر 500 ج.م',
        savings: 'خصم 500 ج.م',
        savingsAmount: '500 ج.م',
        title: 'باك 2 هودي: الأسود + الرمادي',
        shortTitle: 'باك 2 هودي',
        heroHeadline: 'هوديان أساسيان للشتاء. راحة تدوم كل يوم.',
        heroDescription:
            'الأسود والرمادي من قطن مصري 100% صُنع في مصر بدون أي بوليستر. اختر مقاس كل قطعة، وجرّبها عند الباب قبل الاستلام.',
        description: 'هودي قطن مصري 100% باللون الأسود مع هودي باللون الرمادي، مريح للشتاء وصُنع في مصر.',
        price: '2,950 ج.م',
        originalPrice: '3,450 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            {
                productId: 'black-hoodie',
                colorName: 'Black',
                nameAr: 'هودي أسود',
                noteAr: 'هودي شتوي مريح باللون الأسود من القطن المصري 100%، مناسب لكل يوم.',
                image: '/assets/black-hoodie.jpeg',
                imageAlt: 'هودي أسود قطن مصري',
                heightPx: 300,
                quantity: 1,
            },
            {
                productId: 'gray-hoodie',
                colorName: 'Gray',
                nameAr: 'هودي رمادي',
                noteAr: 'هودي شتوي مريح باللون الرمادي من القطن المصري 100%، ناعم ودافئ.',
                image: '/assets/gray-hoodie.jpeg',
                imageAlt: 'هودي رمادي قطن مصري',
                heightPx: 340,
                quantity: 1,
            },
        ],
    },
    {
        id: 'trio-winter',
        tag: 'التشكيلة الثلاثية الكاملة',
        badgeLabel: 'تريو الشتاء · وفّر 700 ج.م',
        savings: 'خصم 700 ج.م',
        savingsAmount: '700 ج.م',
        title: 'تريو الشتاء: أسود + أخضر + أزرق',
        shortTitle: 'تريو الشتاء',
        heroHeadline: 'ثلاث هوديز مريحة. خزانة شتوية كاملة.',
        heroDescription:
            'الأسود والأخضر والأزرق، كلها من قطن مصري 100% صُنعت في مصر بدون أي بوليستر. اختر مقاس كل قطعة، وجرّبها عند الباب قبل الاستلام.',
        description: 'ثلاث قطع مريحة للشتاء من القطن المصري 100% باللون الأسود والأخضر والأزرق، صُنعت في مصر.',
        price: '4,350 ج.م',
        originalPrice: '5,050 ج.م',
        cta: 'اطلب باقة التريو بخصم 700 ج',
        popular: true,
        components: [
            {
                productId: 'black-hoodie',
                colorName: 'Black',
                nameAr: 'هودي أسود',
                noteAr: 'هودي شتوي مريح باللون الأسود من القطن المصري 100%، بقصة مريحة.',
                image: '/assets/black-hoodie.jpeg',
                imageAlt: 'هودي أسود قطن مصري',
                heightPx: 300,
                quantity: 1,
            },
            {
                productId: 'green-hoodie',
                colorName: 'Green',
                nameAr: 'هودي أخضر',
                noteAr: 'هودي شتوي مريح باللون الأخضر من القطن المصري 100%، مثالي للشتاء.',
                image: '/assets/green-hoodie.jpeg',
                imageAlt: 'هودي أخضر قطن مصري',
                heightPx: 340,
                quantity: 1,
            },
            {
                productId: 'blue-hoodie',
                colorName: 'Blue',
                nameAr: 'هودي أزرق',
                noteAr: 'هودي شتوي مريح باللون الأزرق من القطن المصري 100%، دافئ وناعم.',
                image: '/assets/blue-hoodie.jpeg',
                imageAlt: 'هودي أزرق قطن مصري',
                heightPx: 320,
                quantity: 1,
            },
        ],
    },
    {
        id: 'earth-duo',
        tag: 'حزمة الألوان المميزة',
        badgeLabel: 'باك الألوان المميزة · وفّر 450 ج.م',
        savings: 'خصم 450 ج.م',
        savingsAmount: '450 ج.م',
        title: 'باك الألوان المميزة: أصفر + أخضر',
        shortTitle: 'باك الألوان المميزة',
        heroHeadline: 'لونان مميزان للشتاء. قطن مصري 100%.',
        heroDescription:
            'الأصفر والأخضر من قطن مصري 100% صُنع في مصر بدون أي بوليستر. اختر مقاس كل قطعة، وجرّبها عند الباب قبل الاستلام.',
        description: 'هودي أصفر وهودي أخضر من القطن المصري 100%، مريحان للشتاء وصُنعا في مصر.',
        price: '2,850 ج.م',
        originalPrice: '3,300 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            {
                productId: 'yellow-hoodie',
                colorName: 'Yellow',
                nameAr: 'هودي أصفر',
                noteAr: 'هودي شتوي مريح باللون الأصفر من القطن المصري 100%، إطلالة شتوية مختلفة.',
                image: '/assets/yellow-hoodie.jpeg',
                imageAlt: 'هودي أصفر قطن مصري',
                heightPx: 300,
                quantity: 1,
            },
            {
                productId: 'green-hoodie',
                colorName: 'Green',
                nameAr: 'هودي أخضر',
                noteAr: 'هودي شتوي مريح باللون الأخضر من القطن المصري 100%، ناعم ودافئ.',
                image: '/assets/green-hoodie.jpeg',
                imageAlt: 'هودي أخضر قطن مصري',
                heightPx: 340,
                quantity: 1,
            },
        ],
    },
];

export const DEFAULT_OFFER_ID = 'trio-winter';

export function getOfferById(id: string): OfferBundle | undefined {
    return OFFER_BUNDLES.find((offer) => offer.id === id);
}
