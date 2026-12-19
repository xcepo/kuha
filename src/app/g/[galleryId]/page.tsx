import { Suspense } from 'react';
import { createServiceClient } from '@/lib/supabase/server';
import { loadGallery } from '@/lib/server/gallery';

export const metadata = { title: 'Your photos', robots: { index: false, follow: false } };

export default function GalleryPage({ params }: { params: Promise<{ galleryId: string }> }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <Suspense fallback={<p className="text-center text-neutral-500">Loading your photos…</p>}>
        <Gallery params={params} />
      </Suspense>
    </main>
  );
}

async function Gallery({ params }: { params: Promise<{ galleryId: string }> }) {
  const { galleryId } = await params;
  const g = await loadGallery(createServiceClient(), galleryId, new Date());

  if (g.status === 'notfound') return <Message title="Gallery not found" body="Check the link or scan the QR code again." />;
  if (g.status === 'expired') return <Message title="This gallery has expired" body="Photos are deleted after the gallery expires, to protect your privacy." />;

  return (
    <>
      <h1 className="text-3xl font-black">Your photos from {g.studioName}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Available until {new Date(g.expiresAt).toLocaleDateString('en-PH', { dateStyle: 'long', timeZone: 'Asia/Manila' })}. Save them before then.
      </p>
      {g.photos.length === 0 ? (
        <p className="mt-10 rounded-xl bg-neutral-100 p-6 text-center text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
          Photos are still uploading, refresh in a minute.
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-4">
          {g.photos.map((p, i) => (
            <li key={i} className={p.kind === 'composite' ? 'col-span-2' : ''}>
              <img src={p.url} alt={p.kind === 'composite' ? 'Final photo' : `Shot ${i}`} className="mx-auto max-h-[80vh] rounded-lg shadow" />
              <a href={p.downloadUrl} className="mt-2 block text-center font-semibold text-rose-600 underline">Download</a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-black">{title}</h1>
      <p className="mt-3 text-neutral-500">{body}</p>
    </div>
  );
}
