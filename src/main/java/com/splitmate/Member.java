package com.splitmate;
import jakarta.persistence.*;
@Entity
public class Member {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    public String name;
}
