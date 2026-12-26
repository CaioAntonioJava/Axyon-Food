CREATE TABLE restaurant (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    slug VARCHAR(70) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    capacity INT NOT NULL CHECK (capacity BETWEEN 1 AND 100),
    paused BOOLEAN NOT NULL,
    delivery_fee INT NOT NULL CHECK (delivery_fee >= 0)
);

CREATE TABLE operator_account (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    restaurant_id BIGINT NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurant(id)
);

CREATE TABLE product (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    restaurant_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(300) NOT NULL,
    price INT NOT NULL CHECK (price > 0),
    FOREIGN KEY (restaurant_id) REFERENCES restaurant(id)
);

CREATE TABLE food_order (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    restaurant_id BIGINT NOT NULL,
    token VARCHAR(36) NOT NULL UNIQUE,
    customer VARCHAR(60) NOT NULL,
    mode VARCHAR(20) NOT NULL,
    address VARCHAR(240) NOT NULL,
    note VARCHAR(240) NOT NULL,
    slot BIGINT NOT NULL,
    created BIGINT NOT NULL,
    stage VARCHAR(20) NOT NULL,
    total INT NOT NULL CHECK (total > 0),
    FOREIGN KEY (restaurant_id) REFERENCES restaurant(id)
);

CREATE INDEX ix_order_capacity ON food_order(restaurant_id, slot, stage);

CREATE TABLE order_line (
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    unit_price INT NOT NULL,
    quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 50),
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (order_id) REFERENCES food_order(id)
);
