-- ============================================================
-- PATCH: Sổ điểm tích lũy khách hàng
-- Chạy trong SQL Editor của Supabase (an toàn để chạy lại nhiều lần)
-- ============================================================

-- Bảng khách hàng tích điểm
create table if not exists loyalty_customers (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid references shops(id) on delete cascade,
  name       text not null,
  phone      text,
  points     integer not null default 0 check (points >= 0),
  created_at timestamptz default now()
);

-- Index tìm kiếm nhanh theo tên, điện thoại
create index if not exists idx_loyalty_phone on loyalty_customers (phone);
create index if not exists idx_loyalty_shop  on loyalty_customers (shop_id);

-- Bảng lịch sử giao dịch điểm
create table if not exists loyalty_transactions (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid references loyalty_customers(id) on delete cascade,
  delta       integer not null,       -- dương = cộng, âm = trừ/đổi
  note        text,
  seller      text,                   -- tên người bán thực hiện
  created_at  timestamptz default now()
);

create index if not exists idx_loyalty_tx_cust on loyalty_transactions (customer_id);

-- ── RLS ───────────────────────────────────────────────────────────────────────
alter table loyalty_customers    enable row level security;
alter table loyalty_transactions enable row level security;

-- Chỉ thành viên cùng quầy mới thấy / sửa được
create policy if not exists "loyalty_customers_shop_access"
  on loyalty_customers for all
  using (
    shop_id in (
      select shop_id from shop_members where user_id = auth.uid()
    )
  );

create policy if not exists "loyalty_tx_access"
  on loyalty_transactions for all
  using (
    customer_id in (
      select id from loyalty_customers
      where shop_id in (
        select shop_id from shop_members where user_id = auth.uid()
      )
    )
  );

-- ── Hàm cộng/trừ điểm (atomic) ───────────────────────────────────────────────
create or replace function loyalty_add_points(
  p_customer_id uuid,
  p_delta       integer,
  p_note        text default ''
) returns void
language plpgsql security definer as $$
begin
  -- Cập nhật tổng điểm
  update loyalty_customers
  set points = points + p_delta
  where id = p_customer_id;

  -- Ghi lịch sử
  insert into loyalty_transactions (customer_id, delta, note, seller)
  values (p_customer_id, p_delta, p_note,
          (select raw_user_meta_data->>'seller_name'
           from auth.users where id = auth.uid()));
end;
$$;

-- ── Realtime ──────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table loyalty_customers;
alter publication supabase_realtime add table loyalty_transactions;
