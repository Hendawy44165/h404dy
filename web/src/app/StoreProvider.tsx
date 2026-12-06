'use client';

/**
 * Redux store provider for the App Router.
 * Creates a single store instance per client, bootstraps the auth/cart session
 * on mount, and reacts when the Next.js proxy replaces the session with a
 * fresh guest.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { getMe } from '@/services/auth';
import { getCart } from '@/services/cart';
import { subscribeToSessionRecovered } from '@/services/sessionEvents';
import { authFailed, authLoaded, authLoading } from '@/store/features/authSlice';
import { cartFailed, cartLoaded, cartLoading } from '@/store/features/cartSlice';
import { useAppDispatch } from '@/store/hooks';
import { makeStore, type AppStore } from '@/store/store';

/**
 * Invisible bootstrap component mounted inside the store provider.
 * Loads the current user and cart, then refreshes Redux whenever the proxy
 * reports that the browser was switched to a new guest identity.
 * @returns Nothing; renders null and only performs side effects.
 */
function SessionBootstrap() {
    const dispatch = useAppDispatch();
    const recoveringRef = useRef(false);
    const pendingRef = useRef(false);

    useEffect(() => {
        let active = true;

        async function bootstrap() {
            dispatch(authLoading());
            dispatch(cartLoading());
            try {
                const user = (await getMe()).user;
                if (!active) return;
                dispatch(authLoaded(user));
                const cart = await getCart();
                if (!active) return;
                dispatch(cartLoaded(cart));
            } catch (error) {
                if (!active) return;
                const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات الحساب.';
                dispatch(authFailed(message));
                dispatch(cartFailed(message));
            }
        }

        void bootstrap();
        return () => {
            active = false;
        };
    }, [dispatch]);

    useEffect(() => {
        let active = true;

        async function refreshAfterRecovery() {
            if (recoveringRef.current) {
                pendingRef.current = true;
                return;
            }

            recoveringRef.current = true;
            try {
                do {
                    pendingRef.current = false;
                    const user = (await getMe()).user;
                    if (!active) return;
                    dispatch(authLoaded(user));

                    const cart = await getCart();
                    if (!active) return;
                    dispatch(cartLoaded(cart));
                } while (pendingRef.current && active);
            } catch (error) {
                if (!active) return;
                const message = error instanceof Error ? error.message : 'تعذر تحديث بيانات الحساب.';
                dispatch(authFailed(message));
                dispatch(cartFailed(message));
            } finally {
                recoveringRef.current = false;
            }
        }

        const unsubscribe = subscribeToSessionRecovered(() => {
            if (!active) return;
            void refreshAfterRecovery();
        });

        return () => {
            active = false;
            unsubscribe();
        };
    }, [dispatch]);

    return null;
}

/**
 * Client wrapper that supplies the Redux store to the app.
 * @param children - React subtree that receives the Redux context.
 * @returns The react-redux Provider with session bootstrap and children.
 */
export default function StoreProvider({ children }: { children: ReactNode }) {
    const storeRef = useRef<AppStore | null>(null);
    if (!storeRef.current) storeRef.current = makeStore();

    return (
        <Provider store={storeRef.current}>
            <SessionBootstrap />
            {children}
        </Provider>
    );
}
