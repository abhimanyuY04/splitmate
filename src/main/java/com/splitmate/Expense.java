package com.splitmate;
import jakarta.persistence.*;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import java.time.LocalDate;
import java.util.*;
@Entity
public class Expense {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    public String title;
    public long paise;
    public Long payerId;
    // naye columns nullable hain, purana data safe rahega
    public LocalDate date;
    public String category;
    public String description;
    public String splitType; // EQUAL, UNEQUAL, PERCENT
    @ElementCollection(fetch = FetchType.EAGER) @Fetch(FetchMode.SUBSELECT)
    public List<Long> sharedBy = new ArrayList<>();
    // UNEQUAL: paise, PERCENT: percent x 100
    @ElementCollection(fetch = FetchType.EAGER) @Fetch(FetchMode.SUBSELECT)
    public Map<Long, Long> splitValues = new HashMap<>();
}
