import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_PRODUCT_QUERY } from '@/lib/productQuery';
import ProductFilters from './ProductFilters';

describe('ProductFilters', () => {
    it('starts closed and shows applied filters again after closing', () => {
        render(
            <ProductFilters
                activeFilters={{ ...EMPTY_PRODUCT_QUERY, size: ['M'], minPrice: 500 }}
                draft={{ ...EMPTY_PRODUCT_QUERY, size: ['M'], minPrice: 500 }}
                onDraftChange={vi.fn()}
                onSubmit={vi.fn()}
                onClear={vi.fn()}
                onToggle={vi.fn()}
                onPriceChange={vi.fn()}
            />,
        );

        expect(screen.queryByRole('form', { name: 'تصفية المنتجات' })).not.toBeInTheDocument();
        expect(screen.getByText('المقاس: M')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /فتح الفلاتر/ }));
        expect(screen.getByRole('form', { name: 'تصفية المنتجات' })).toBeInTheDocument();
        expect(screen.queryByLabelText('الفلاتر المطبقة')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /إغلاق الفلاتر/ }));
        expect(screen.queryByRole('form', { name: 'تصفية المنتجات' })).not.toBeInTheDocument();
        expect(screen.getByText('المقاس: M')).toBeInTheDocument();
        expect(screen.getByText('من 500 ج.م')).toBeInTheDocument();
    });

    it('closes after applying filters', () => {
        const onSubmit = vi.fn();
        render(
            <ProductFilters
                activeFilters={EMPTY_PRODUCT_QUERY}
                draft={EMPTY_PRODUCT_QUERY}
                onDraftChange={vi.fn()}
                onSubmit={onSubmit}
                onClear={vi.fn()}
                onToggle={vi.fn()}
                onPriceChange={vi.fn()}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: /فتح الفلاتر/ }));
        fireEvent.submit(screen.getByRole('form', { name: 'تصفية المنتجات' }));

        expect(onSubmit).toHaveBeenCalledOnce();
        expect(screen.queryByRole('form', { name: 'تصفية المنتجات' })).not.toBeInTheDocument();
    });
});
