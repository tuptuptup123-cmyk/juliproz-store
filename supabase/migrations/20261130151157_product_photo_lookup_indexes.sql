-- Bound time waiting for the small catalogue table during an active sale.
SET LOCAL lock_timeout = '2s';
CREATE INDEX products_image_url_idx ON public.products (image_url);
CREATE INDEX products_photos_containment_idx ON public.products USING gin (photos jsonb_path_ops);
