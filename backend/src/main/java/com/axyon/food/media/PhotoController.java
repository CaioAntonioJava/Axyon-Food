package com.axyon.food.media;

import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
class PhotoController {
    private final Photos photos;
    PhotoController(Photos photos) { this.photos = photos; }

    @GetMapping(value = "/api/v1/public/photos/{id}", produces = MediaType.IMAGE_JPEG_VALUE)
    ResponseEntity<byte[]> photo(@PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(java.time.Duration.ofHours(1)))
            .body(photos.get(id));
    }
}
