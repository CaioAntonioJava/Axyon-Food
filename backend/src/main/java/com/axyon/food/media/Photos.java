package com.axyon.food.media;

import jakarta.persistence.EntityManager;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.*;
import java.util.*;

@Service
public class Photos {
    private static final String PREFIX = "data:image/jpeg;base64,";
    private final EntityManager db;

    Photos(EntityManager db) { this.db = db; }

    // The image and the owning entity are updated in one transaction.
    @Transactional(propagation = Propagation.MANDATORY)
    public String replace(long tenant, String current, String input) {
        if (input == null || input.equals(current)) return current;
        if (current != null) {
            var old = db.find(MenuPhoto.class, current);
            if (old != null && old.restaurantId == tenant) db.remove(old);
        }
        if (input.isEmpty()) return null;
        if (!input.startsWith(PREFIX) || input.length() > 1000000) throw invalid();
        var photo = new MenuPhoto();
        photo.id = UUID.randomUUID().toString();
        photo.restaurantId = tenant;
        try {
            var bytes = Base64.getDecoder().decode(input.substring(PREFIX.length()));
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var reader = ImageIO.getImageReadersByFormatName("JPEG").next();
                try {
                    reader.setInput(stream, true, true);
                    if (reader.getWidth(0) > 960 || reader.getHeight(0) > 960) throw invalid();
                    var output = new ByteArrayOutputStream();
                    ImageIO.write(reader.read(0), "jpg", output);
                    photo.content = output.toByteArray();
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | IllegalArgumentException e) {
            throw invalid();
        }
        db.persist(photo);
        return photo.id;
    }

    @Transactional(readOnly = true)
    byte[] get(String id) {
        var photo = db.find(MenuPhoto.class, id);
        if (photo == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Imagem não encontrada.");
        return photo.content;
    }

    private ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Imagem inválida ou grande demais.");
    }
}
