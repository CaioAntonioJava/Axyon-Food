ALTER TABLE restaurant ADD COLUMN business_rules VARCHAR(12000);
ALTER TABLE food_order ADD COLUMN neighborhood VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE food_order ADD COLUMN freight INT NOT NULL DEFAULT 0;
ALTER TABLE food_order ADD COLUMN discount INT NOT NULL DEFAULT 0;
ALTER TABLE food_order ADD COLUMN coupon VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE food_order ADD COLUMN payment VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN';
ALTER TABLE food_order ADD COLUMN tendered INT;
ALTER TABLE food_order ADD COLUMN received BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE food_order SET freight = total - (
    SELECT COALESCE(SUM(unit_price * quantity), 0) FROM order_line WHERE order_id = food_order.id
) WHERE mode = 'DELIVERY';
CREATE INDEX ix_sales_period ON food_order(restaurant_id, created);
CREATE INDEX ix_coupon_redemptions ON food_order(restaurant_id, coupon, stage);
