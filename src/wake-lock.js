// Keep the screen awake while Calons is visible in the browser/PWA.
// On native Android, MainActivity sets FLAG_KEEP_SCREEN_ON directly.
export function keepScreenAwake(nav, doc, win) {
 if (!nav?.wakeLock?.request) return () => {};
 let disposed = false;
 let sentinel = null;
 let pending = null;

 const release = () => {
  const current = sentinel;
  sentinel = null;
  if (current) current.release().catch(() => {});
 };

 const acquire = () => {
  if (disposed || doc.hidden || sentinel || pending) return;
  let req;
  try {
   req = nav.wakeLock.request('screen');
  } catch {
   return;
  }
  pending = Promise.resolve(req)
   .then(lock => {
    pending = null;
    if (!lock) return;
    if (disposed || doc.hidden) {
     lock.release?.().catch(() => {});
     return;
    }
    sentinel = lock;
    const onRelease = () => {
     if (sentinel === lock) sentinel = null;
    };
    lock.addEventListener?.('release', onRelease, { once: true });
   })
   .catch(() => {
    pending = null;
   });
 };

 const onVisibility = () => {
  if (doc.hidden) release();
  else acquire();
 };
 const onGesture = () => acquire();

 doc.addEventListener('visibilitychange', onVisibility);
 win?.addEventListener?.('pointerdown', onGesture, { passive: true });
 win?.addEventListener?.('keydown', onGesture, { passive: true });
 acquire();

 return () => {
  disposed = true;
  doc.removeEventListener('visibilitychange', onVisibility);
  win?.removeEventListener?.('pointerdown', onGesture);
  win?.removeEventListener?.('keydown', onGesture);
  release();
 };
}
