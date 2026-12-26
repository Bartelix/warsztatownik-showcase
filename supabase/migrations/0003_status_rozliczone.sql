alter table public.repairs
  drop constraint repairs_status_check,
  add constraint repairs_status_check
    check (status in ('w_trakcie', 'czeka_na_czesci', 'zrobione', 'rozliczone'));

comment on column public.repairs.status is 'w_trakcie | czeka_na_czesci | zrobione | rozliczone';
