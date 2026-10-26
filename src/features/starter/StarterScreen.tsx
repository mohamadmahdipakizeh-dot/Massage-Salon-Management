import './StarterScreen.css'

function StarterScreen() {
  return (
    <main className="starter">
      <section className="starter__card">
        <p className="starter__badge">فاز ۸٫۱ — صفحهٔ موقت</p>

        <h1 className="starter__title" dir="ltr">
          MSM
        </h1>
        <p className="starter__subtitle">مدیریت سالن ماساژ</p>

        <p className="starter__message">
          پروژه با موفقیت مقداردهی اولیه شد و اسکلت برنامه آماده است.
        </p>

        <p className="starter__note">
          این صفحه فقط یک نمایش آزمایشی است و داشبورد نهایی برنامه نیست.
        </p>
      </section>
    </main>
  )
}

export default StarterScreen
