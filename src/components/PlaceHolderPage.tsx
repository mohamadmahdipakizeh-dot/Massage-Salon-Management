import './PlaceholderpPage.css'

interface PlaceholderPageProps {
  // Persian name of the section, shown inside the message.
  sectionName: string
}

// Temporary content shown by sections that are not built yet (Phase 8.3).
// It states clearly that the section has no real functionality, so an empty
// screen is never mistaken for a finished feature.
// It has no heading on purpose: the top bar (AppShell) shows the page title.
function PlaceholderPage({ sectionName }: PlaceholderPageProps) {
  return (
    <section className="placeholder-page">
      <p className="placeholder-page__badge">به‌زودی</p>
      <p className="placeholder-page__message">
        بخش «{sectionName}» هنوز ساخته نشده است.
      </p>
    </section>
  )
}

export default PlaceholderPage