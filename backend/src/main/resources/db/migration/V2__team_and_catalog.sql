ALTER TABLE operator_account ADD COLUMN display_name VARCHAR(80) NOT NULL DEFAULT 'Responsável';
ALTER TABLE operator_account ADD COLUMN access_role VARCHAR(20) NOT NULL DEFAULT 'OWNER';
ALTER TABLE operator_account ADD COLUMN enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE operator_account ADD COLUMN session_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE product ADD COLUMN category VARCHAR(60) NOT NULL DEFAULT 'Geral';
ALTER TABLE product ADD COLUMN available BOOLEAN NOT NULL DEFAULT TRUE;
UPDATE product SET category = 'Pratos' WHERE name IN
    ('Frango grelhado','Bife à parmegiana','Feijoada completa','Strogonoff de frango','Bowl vegetariano');
UPDATE product SET category = 'Bebidas' WHERE name IN ('Suco de laranja','Coca-Cola','Café coado');
UPDATE product SET category = 'Sobremesas' WHERE name = 'Pudim de leite';
UPDATE product SET category = 'Lanches' WHERE name = 'Pão de queijo';
