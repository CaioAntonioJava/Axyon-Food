package com.axyon.food.identity;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class Accounts {
    private final Operators operators;
    private final BCryptPasswordEncoder passwords;

    Accounts(Operators operators, BCryptPasswordEncoder passwords) {
        this.operators = operators;
        this.passwords = passwords;
    }

    public void register(long restaurant, String email, String password) {
        operators.save(new Operator(restaurant, email, passwords.encode(password)));
    }
}
