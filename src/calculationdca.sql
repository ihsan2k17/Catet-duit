declare
  rateperbulan numeric(10,4);
  countmonth int;
  total numeric := 0;
  currentinvest numeric;
  bunga numeric;
  totalbunga numeric := 0;
  startdate date;
  offset_month int;
  datereal date;
  baris int := 1;
begin
 -- rateperbulan := (p_percentaseyyear / 100) / 12;
  rateperbulan := power(1+(p_percentaseyyear/100.0), 1.0/12)-1;
  -- bikin temp table pakai dynamic SQL
  execute '
    create temporary table tampunganperiods (
      id int,
      dcainvestasi numeric,
      months int,
      cumstart int,
      cumend int,
      startdate date
    ) on commit drop
  ';

  execute '
    create temporary table tabelrincian (
      id int,
      periode text,
      currentinvestasi numeric,
      percentase numeric,
      inves numeric,
      rinciandata numeric,
      bunga numeric,
      totalbunga numeric
    ) on commit drop
  ';

  -- insert data ke tampunganperiods
  with tampunganparam as (
    select
      row_number() over(order by (value->>'startdate')::date, (value->>'enddate')::date) as id,
      (value->>'startdate')::date as startdate,
      (value->>'enddate')::date as enddate,
      (value->>'dcainvestment')::numeric as dcainvestment
    from jsonb_array_elements(p_params)
  )
  insert into tampunganperiods
  select
    t.id,
    t.dcainvestment,
    ((date_part('year', t.enddate)*12 + date_part('month', t.enddate)) - (date_part('year', t.startdate)*12 + date_part('month', t.startdate)) + 1) as months,
    coalesce((
      select sum(((date_part('year', t2.enddate)*12 + date_part('month', t2.enddate)) -
                  (date_part('year', t2.startdate)*12 + date_part('month', t2.startdate)) + 1))
      from tampunganparam t2 where t2.id < t.id
    ),0) + 1 as cumstart,
    (
      select sum(((date_part('year', t3.enddate)*12 + date_part('month', t3.enddate)) -
                  (date_part('year', t3.startdate)*12 + date_part('month', t3.startdate)) + 1))
      from tampunganparam t3 where t3.id <= t.id
    ) as cumend,
    t.startdate
  from tampunganparam t;

  select sum(months) into countmonth from tampunganperiods;

  while baris <= countmonth loop
    select t.dcainvestasi, t.dcainvestasi, baris - cumstart, t.startdate
    into currentinvest, currentinvest, offset_month, startdate
    from tampunganperiods t
    where baris between cumstart and cumend
    limit 1;

    bunga := (total + currentinvest) * rateperbulan;
    total := total + currentinvest + bunga;
    totalbunga := totalbunga + bunga;
    datereal := startdate + (interval '1 month' * offset_month);

    insert into tabelrincian
    values (
      baris,
      to_char(datereal, 'MM-YYYY'),
      currentinvest,
      rateperbulan,
      currentinvest,
      total,
      bunga,
      totalbunga
    );

    baris := baris + 1;
  end loop;

  return (
    select jsonb_agg(jsonb_build_object(
      'id', y.id,
      'periode', y.periode,
      'Percentase Monthly', to_char(y.percentase * 100, 'FM999999990.00') || '%',
      'Value', to_char(y.inves, 'FM999G999G999'),
      'Rincian Data', to_char(y.rinciandata, 'FM999G999G999'),
      'Bunga Bertumbuh', to_char(y.bunga, 'FM999G999G999'),
      'Nilai Bunga', to_char(y.totalbunga, 'FM999G999G999')
    ))
    from tabelrincian y
  );
end;