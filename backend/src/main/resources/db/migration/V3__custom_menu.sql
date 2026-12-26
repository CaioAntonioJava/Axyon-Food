CREATE TABLE menu_photo (
    id VARCHAR(36) PRIMARY KEY,
    restaurant_id BIGINT NOT NULL,
    content LONGBLOB NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurant(id)
);

ALTER TABLE restaurant ADD COLUMN logo VARCHAR(36);
ALTER TABLE restaurant ADD COLUMN accent VARCHAR(7) NOT NULL DEFAULT '#cb411b';
ALTER TABLE restaurant ADD COLUMN tagline VARCHAR(140) NOT NULL DEFAULT '';
ALTER TABLE product ADD COLUMN photo VARCHAR(36);
ALTER TABLE product ADD COLUMN customization VARCHAR(10000);

ALTER TABLE order_line ADD COLUMN line_no INT NOT NULL DEFAULT 0;
ALTER TABLE order_line ADD COLUMN details VARCHAR(2400) NOT NULL DEFAULT '';
CREATE INDEX ix_order_line_parent ON order_line(order_id);
ALTER TABLE order_line DROP PRIMARY KEY;
ALTER TABLE order_line ADD PRIMARY KEY (order_id, product_id, line_no);
