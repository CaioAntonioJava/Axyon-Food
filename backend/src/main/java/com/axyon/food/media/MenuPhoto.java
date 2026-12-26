package com.axyon.food.media;

import jakarta.persistence.*;

@Entity
class MenuPhoto {
    @Id String id;
    long restaurantId;
    @Lob byte[] content;
}
