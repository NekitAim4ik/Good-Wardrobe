-- Ограничения, которые Prisma не умеет описывать в schema.prisma.
-- Как применить:
--   1) npx prisma migrate dev --create-only --name items
--   2) открыть prisma/migrations/<дата>_items/migration.sql и вставить в КОНЕЦ файла всё, что ниже
--   3) npm run db:migrate

-- Баланс не может стать отрицательным (AC-PTS-03, FR-PTS-04)
ALTER TABLE "User" ADD CONSTRAINT "user_balances_non_negative" CHECK ("points" >= 0 AND "dobroPoints" >= 0);

-- Оценка отзыва 1..5
ALTER TABLE "Review" ADD CONSTRAINT "review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);

-- Количество вещей и вес
ALTER TABLE "Item" ADD CONSTRAINT "item_quantity_positive" CHECK ("quantity" >= 1);
ALTER TABLE "Item" ADD CONSTRAINT "item_weight_positive" CHECK ("weightKg" IS NULL OR "weightKg" > 0);

-- Один получатель — один незавершённый запрос на вещь (защита от дублей и гонок)
CREATE UNIQUE INDEX "deal_one_open_request_per_receiver" ON "Deal" ("itemId", "receiverId")
  WHERE "status" IN ('requested', 'negotiating', 'awaiting_handover', 'awaiting_receiver_confirmation', 'in_review');

-- Вещь можно «договорить» только с одним получателем одновременно (резерв)
CREATE UNIQUE INDEX "deal_one_reservation_per_item" ON "Deal" ("itemId")
  WHERE "status" IN ('awaiting_handover', 'awaiting_receiver_confirmation');
