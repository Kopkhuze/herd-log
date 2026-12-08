-- Several statements, comments, and a trigger whose body contains ";".
-- The runner must run this as one piece, not split it on ";".

create table animal_count (total integer not null);
insert into animal_count (total) values (0);

/* Keep the count up to date; this comment has a ; in it too. */
create trigger count_new_animal after insert on animals
begin
  update animal_count set total = total + 1;
  select 'a ; inside a string';
end;
