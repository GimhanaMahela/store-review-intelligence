-- F3/F9: product picture and price, copied from the store on each sync.
-- image_url is http(s) from the store, or a local path for the demo.
alter table products add column image_url text;
alter table products add column price text;
