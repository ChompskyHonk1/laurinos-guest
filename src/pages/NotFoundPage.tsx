import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Wordmark } from '../components/Wordmark';

export function NotFoundPage() {
  return (
    <div className="page-enter flex min-h-[75dvh] flex-col items-center justify-center px-5 pb-tabbar text-center">
      <Wordmark size="md" asLink={false} />
      <p className="eyebrow mt-8">Page not found</p>
      <h1 className="mt-2 max-w-[300px] font-display text-[30px] font-semibold leading-tight text-navy">
        This table isn&apos;t set
      </h1>
      <p className="mt-2.5 max-w-[290px] text-[14px] leading-relaxed text-navy/85">
        The page you were looking for isn&apos;t on the menu. Let&apos;s get you back to something
        good.
      </p>
      <Link to="/" className="btn-primary mt-6 px-7">
        <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2.2} />
        Back to home
      </Link>
    </div>
  );
}
