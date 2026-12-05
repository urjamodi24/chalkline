import AppHeader from '@/components/AppHeader';
import TemplateGallery from '@/components/templates/TemplateGallery';

export const metadata = {
  title: 'Templates · Chalkline',
  description: 'Ready-made quizzes, flashcard decks and boards to use, learn from and copy.',
};

/** The template gallery. `?kind=quiz|deck|board` opens it on that tab. */
export default async function TemplatesPage({ searchParams }) {
  const { kind } = await searchParams;
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <TemplateGallery initialKind={typeof kind === 'string' ? kind : 'all'} />
    </div>
  );
}
