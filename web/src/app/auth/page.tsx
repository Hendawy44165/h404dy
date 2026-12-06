'use client';

/**
 * Authentication route (`/auth`).
 * Provides login and registration tabs, client-side validation, redirect
 * sanitization, and post-auth cart hydration via the Redux store.
 */

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, LockKeyhole, Mail, Phone, ShieldCheck, UserRound } from 'lucide-react';
import { getCart } from '@/services/cart';
import { login, register, toArabicAuthError } from '@/services/auth';
import { authLoaded } from '@/store/features/authSlice';
import { cartLoaded } from '@/store/features/cartSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/**
 * Form mode: existing-user login or new-account registration.
 */
type Mode = 'login' | 'register';

const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Sanitizes the post-auth redirect target from the `next` query param.
 * Only same-origin absolute paths are allowed; missing, protocol-relative, or
 * auth-loop targets fall back to `/profile`.
 *
 * @param value Raw `next` query value.
 * @returns A safe internal path.
 */
function safeNext(value: string | null): string {
    if (!value) return '/profile';
    if (!value.startsWith('/') || value.startsWith('//')) return '/profile';
    if (value === '/auth' || value.startsWith('/auth?') || value.startsWith('/auth#')) {
        return '/profile';
    }
    return value;
}

/**
 * Validates auth form fields for the current mode.
 *
 * @param mode Whether validating login or registration.
 * @param fields Current form values.
 * @returns An Arabic validation message, or an empty string when valid.
 */
function validate(
    mode: Mode,
    fields: {
        fullName: string;
        email: string;
        phone: string;
        password: string;
        confirmPassword: string;
    },
): string {
    if (!emailPattern.test(fields.email.trim())) return 'أدخل بريداً إلكترونياً صحيحاً.';
    if (mode === 'register' && fields.fullName.trim().length < 2) return 'أدخل الاسم بالكامل.';
    if (mode === 'register' && fields.phone.trim() && fields.phone.replace(/\D/g, '').length < 7) {
        return 'أدخل رقم هاتف صحيحاً.';
    }
    if (fields.password.length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.';
    if (mode === 'register' && fields.password !== fields.confirmPassword) {
        return 'كلمتا المرور غير متطابقتين.';
    }
    return '';
}

/**
 * Client-side auth form view.
 * Waits for auth state to settle, redirects already-authenticated users,
 * and handles both login and registration submissions.
 *
 * @returns The auth page, or a loading state while auth initializes.
 */
function AuthRoute() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const dispatch = useAppDispatch();
    const auth = useAppSelector((state) => state.auth);
    const next = safeNext(searchParams.get('next'));
    const [mode, setMode] = useState<Mode>('login');
    const [fields, setFields] = useState({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (auth.status === 'ready' && auth.user?.accountType === 'registered') {
            router.replace(next);
        }
    }, [auth.status, auth.user, next, router]);

    /**
     * Updates one form field and clears the current error.
     *
     * @param name Field key to update.
     * @param value New field value.
     */
    function update(name: keyof typeof fields, value: string) {
        setFields((current) => ({ ...current, [name]: value }));
        setError('');
    }

    /**
     * Validates and submits the auth form.
     * Calls login or register, stores the user, hydrates the cart, and redirects.
     *
     * @param event Form submit event; default is prevented.
     */
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const validationError = validate(mode, fields);
        if (validationError) {
            setError(validationError);
            return;
        }

        setSubmitting(true);
        setError('');
        try {
            const result =
                mode === 'login'
                    ? await login({ email: fields.email.trim(), password: fields.password })
                    : await register({
                          email: fields.email.trim(),
                          password: fields.password,
                          fullName: fields.fullName.trim(),
                          phone: fields.phone.trim() || undefined,
                      });
            dispatch(authLoaded(result.user));
            try {
                dispatch(cartLoaded(await getCart()));
            } catch {
                // The cart will be retried by the next page that needs it.
            }
            router.replace(next);
        } catch (reason) {
            setError(toArabicAuthError(reason));
        } finally {
            setSubmitting(false);
        }
    }

    if (auth.status === 'idle' || auth.status === 'loading') {
        return (
            <main className="auth-page">
                <div className="auth-container">
                    <div className="auth-state-card" role="status">
                        جارٍ تجهيز صفحة الحساب…
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="auth-page">
            <div className="auth-container">
                {/* <section className="auth-shell"> */}
                {/* <aside className="auth-aside">
            <span className="checkout-kicker">
              <span className="checkout-kicker-dot" aria-hidden="true" />
              حساب H404DY
            </span>
            <h1>ادخل عالمك المعماري</h1>
            <p className="auth-aside-copy">
              احتفظ بحقيبتك، تابع طلباتك، وأكمل الشراء بسرعة في كل زيارة. حساب واحد لكل
              تفاصيلك داخل المتجر.
            </p>
            <ul className="auth-benefits">
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>حقيبتك تنتقل معك بعد تسجيل الدخول أو إنشاء الحساب.</span>
              </li>
              <li>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>طلباتك وبياناتك خاصة بحسابك فقط.</span>
              </li>
              <li>
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>متابعة حالة كل طلب من صفحة الحساب.</span>
              </li>
            </ul>
            <p className="auth-aside-note">
              التسجيل متاح للعملاء داخل مصر. الدفع عند الاستلام هو وسيلة الدفع المتاحة
              حالياً.
            </p>
          </aside> */}

                <div className="auth-card">
                    <div className="auth-tabs" role="tablist" aria-label="الدخول أو إنشاء حساب">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'login'}
                            className={mode === 'login' ? 'is-active' : undefined}
                            onClick={() => {
                                setMode('login');
                                setError('');
                            }}
                            disabled={submitting}
                        >
                            تسجيل الدخول
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'register'}
                            className={mode === 'register' ? 'is-active' : undefined}
                            onClick={() => {
                                setMode('register');
                                setError('');
                            }}
                            disabled={submitting}
                        >
                            إنشاء حساب
                        </button>
                    </div>

                    <form className="auth-form" onSubmit={submit} noValidate>
                        {mode === 'register' && (
                            <label className="auth-field">
                                <span>الاسم بالكامل</span>
                                <span className="auth-input-wrap">
                                    <UserRound size={18} aria-hidden="true" />
                                    <input type="text" value={fields.fullName} onChange={(event) => update('fullName', event.target.value)} autoComplete="name" placeholder="كريم السيد أحمد" />
                                </span>
                            </label>
                        )}

                        <label className="auth-field">
                            <span>البريد الإلكتروني</span>
                            <span className="auth-input-wrap">
                                <Mail size={18} aria-hidden="true" />
                                <input type="email" dir="ltr" value={fields.email} onChange={(event) => update('email', event.target.value)} autoComplete="email" placeholder="you@example.com" />
                            </span>
                        </label>

                        {mode === 'register' && (
                            <label className="auth-field">
                                <span>
                                    رقم الهاتف <small>(اختياري)</small>
                                </span>
                                <span className="auth-input-wrap">
                                    <Phone size={18} aria-hidden="true" />
                                    <input type="tel" dir="ltr" value={fields.phone} onChange={(event) => update('phone', event.target.value)} autoComplete="tel" placeholder="+20 10 1234 5678" />
                                </span>
                            </label>
                        )}

                        <label className="auth-field">
                            <span>كلمة المرور</span>
                            <span className="auth-input-wrap">
                                <LockKeyhole size={18} aria-hidden="true" />
                                <input
                                    type="password"
                                    dir="ltr"
                                    value={fields.password}
                                    onChange={(event) => update('password', event.target.value)}
                                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                                    placeholder="8 أحرف على الأقل"
                                />
                            </span>
                        </label>

                        {mode === 'register' && (
                            <label className="auth-field">
                                <span>تأكيد كلمة المرور</span>
                                <span className="auth-input-wrap">
                                    <LockKeyhole size={18} aria-hidden="true" />
                                    <input
                                        type="password"
                                        dir="ltr"
                                        value={fields.confirmPassword}
                                        onChange={(event) => update('confirmPassword', event.target.value)}
                                        autoComplete="new-password"
                                        placeholder="أعد كتابة كلمة المرور"
                                    />
                                </span>
                            </label>
                        )}

                        {error && (
                            <p className="auth-error" role="alert">
                                {error}
                            </p>
                        )}

                        <button type="submit" className="auth-submit" disabled={submitting}>
                            {submitting ? 'جارٍ إرسال البيانات…' : mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}
                        </button>
                    </form>

                    <p className="auth-switch">
                        {mode === 'login' ? 'ليس لديك حساب؟' : 'لديك حساب بالفعل؟'}{' '}
                        <button
                            type="button"
                            className="auth-switch-link"
                            onClick={() => {
                                setMode(mode === 'login' ? 'register' : 'login');
                                setError('');
                            }}
                            disabled={submitting}
                        >
                            {mode === 'login' ? 'أنشئ حساباً جديداً' : 'سجّل الدخول'}
                        </button>
                    </p>

                    {/* <p className="auth-legal">
                        بالمتابعة أنت توافق على استخدام بياناتك لإتمام طلباتك داخل المتجر. راجع <Link href="/products">سياسة الشراء</Link>.
                    </p> */}
                </div>
                {/* </section> */}
            </div>
        </main>
    );
}

/**
 * Page shell that suspends while search params resolve.
 * Renders `AuthRoute` inside a Suspense boundary with a loading fallback.
 *
 * @returns The auth page wrapped in Suspense.
 */
export default function AuthPage() {
    return (
        <Suspense
            fallback={
                <main className="auth-page">
                    <div className="auth-container">
                        <div className="auth-state-card" role="status">
                            جارٍ تحميل صفحة الحساب…
                        </div>
                    </div>
                </main>
            }
        >
            <AuthRoute />
        </Suspense>
    );
}
