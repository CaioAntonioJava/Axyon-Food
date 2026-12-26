package com.axyon.food.identity;

public record Member(long restaurantId, String name, String role) {
    public boolean kitchen() { return role.equals("KITCHEN"); }
}
