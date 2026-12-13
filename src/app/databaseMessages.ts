// Persian texts of the "local database could not be opened" screen.
// They live here (not inside the component) so all user-facing text of the
// app stays in *Messages.ts files, like the other screens.

export const DATABASE_ERROR_TITLE = 'باز کردن حافظهٔ برنامه ممکن نشد'

export const DATABASE_ERROR_INTRO =
  'مرورگر اجازهٔ باز کردن حافظهٔ محلی برنامه را نداد. تا این مشکل برطرف نشود، برنامه نمی‌تواند اطلاعات را بخواند یا ذخیره کند.'

// Things the user can try. Order: the most common and harmless first.
export const DATABASE_ERROR_HINTS: readonly string[] = [
  'اگر برنامه را در حالت خصوصی (Incognito یا Private) باز کرده‌ای، آن را در پنجرهٔ عادی مرورگر باز کن.',
  'اگر برنامه در چند تب یا پنجره باز است، بقیه را ببند و دوباره تلاش کن.',
  'فضای خالی دستگاه را بررسی کن؛ پر بودن حافظه می‌تواند جلوی ذخیره‌سازی را بگیرد.',
  'مرورگر را کامل ببند و دوباره باز کن.',
]

// Shown in a highlighted box. It protects the user from the one action that
// would really destroy data.
export const DATABASE_ERROR_WARNING =
  'برای رفع این مشکل «داده‌های سایت» یا «حافظهٔ مرورگر» را پاک نکن، مگر اینکه از اطلاعاتت فایل پشتیبان داشته باشی؛ با پاک کردن آن‌ها اطلاعات برنامه از بین می‌رود.'

export const DATABASE_ERROR_RETRY_LABEL = 'تلاش دوباره'
