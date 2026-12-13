-- Ограничения для пунктов, склада и смен (Prisma не умеет их описывать).
-- Как применить: npx prisma migrate dev --create-only --name points_cabinet,
-- затем вставить всё ниже в КОНЕЦ созданного migration.sql и выполнить npm run db:migrate.

-- Координаты пункта
ALTER TABLE "Point" ADD CONSTRAINT "point_lat_range" CHECK ("lat" BETWEEN -90 AND 90);
ALTER TABLE "Point" ADD CONSTRAINT "point_lng_range" CHECK ("lng" BETWEEN -180 AND 180);
ALTER TABLE "Point" ADD CONSTRAINT "point_issue_cost_non_negative" CHECK ("issueCostPoints" >= 0);

-- Остаток на складе не может стать отрицательным или больше принятого (выдача и списание атомарны)
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_quantity_range" CHECK ("quantity" >= 0 AND "quantity" <= "initialQuantity");
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_initial_positive" CHECK ("initialQuantity" >= 1);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_weight_positive" CHECK ("weightKg" IS NULL OR "weightKg" > 0);
ALTER TABLE "PointOperationLine" ADD CONSTRAINT "operation_line_positive" CHECK ("quantity" >= 1);

-- Смена: есть места и время окончания позже начала
ALTER TABLE "Shift" ADD CONSTRAINT "shift_capacity_positive" CHECK ("capacity" >= 1);
ALTER TABLE "Shift" ADD CONSTRAINT "shift_time_order" CHECK ("endsAt" > "startsAt");
