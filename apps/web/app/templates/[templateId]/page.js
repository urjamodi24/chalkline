import { notFound } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import TemplateView from '@/components/templates/TemplateView';
import { GALLERY, getTemplate } from '@/lib/gallery';

// Templates live in the repo, so every page is built ahead and other ids are not found.
export const dynamicParams = false;

export function generateStaticParams() {
  return GALLERY.map((t) => ({ templateId: t.id }));
}

export async function generateMetadata({ params }) {
  const { templateId } = await params;
  const t = getTemplate(templateId);
  return t ? { title: `${t.title} · Templates · Chalkline`, description: t.description } : {};
}

/** One template: preview, "See how it's made", and Duplicate & Edit. */
export default async function TemplatePage({ params }) {
  const { templateId } = await params;
  if (!getTemplate(templateId)) notFound();
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <TemplateView templateId={templateId} />
    </div>
  );
}
