import type { WorldBootstrapDto } from '@shopverse/shared-types';
import { WorldMapModal } from '@/components/world/world-map-overlay';
import { serverApiGet } from '@/lib/server-api';

export default async function MapPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const bootstrap = await serverApiGet<WorldBootstrapDto>('/world/bootstrap');

  return (
    <WorldMapModal
      districts={bootstrap?.districts ?? []}
      offers={bootstrap?.offers ?? []}
      locale={locale}
      standalone
    />
  );
}
