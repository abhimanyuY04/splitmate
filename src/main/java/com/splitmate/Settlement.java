package com.splitmate;
import jakarta.persistence.*;
import java.time.LocalDate;
@Entity
public class Settlement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    public Long fromId, toId;
    public long paise;
    public LocalDate date;
}
