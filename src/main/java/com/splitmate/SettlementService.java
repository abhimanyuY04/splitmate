package com.splitmate;
import org.springframework.stereotype.Service;
import java.util.*;
@Service
public class SettlementService {
    public record Payment(Long from, Long to, long paise) {}

    // Balance: plus matlab paise lene hain, minus matlab dene hain
    public Map<Long, Long> balances(List<Expense> expenses) {
        Map<Long, Long> bal = new HashMap<>();
        for (Expense e : expenses) {
            bal.merge(e.payerId, e.paise, Long::sum);
            shares(e).forEach((id, share) -> bal.merge(id, -share, Long::sum));
        }
        return bal;
    }

    // Har member ka hissa paise mein; total hamesha e.paise ke barabar
    public Map<Long, Long> shares(Expense e) {
        boolean percent = "PERCENT".equals(e.splitType);
        if ("UNEQUAL".equals(e.splitType)) return e.splitValues;
        int n = e.sharedBy.size();
        Map<Long, Long> out = new LinkedHashMap<>();
        long used = 0;
        for (Long id : e.sharedBy) {
            long share = percent ? e.paise * e.splitValues.get(id) / 10000 : e.paise / n;
            out.put(id, share);
            used += share;
        }
        long left = e.paise - used;
        for (Long id : e.sharedBy) {
            if (left == 0) break;
            if (percent && e.splitValues.get(id) == 0) continue;
            out.merge(id, 1L, Long::sum);
            left--;
        }
        return out;
    }

    // Greedy: sabse bada dene wala, sabse bade lene wale ko pay kare
    public List<Payment> settle(Map<Long, Long> balances) {
        Map<Long, Long> b = new HashMap<>(balances);
        b.values().removeIf(v -> v == 0);
        List<Payment> out = new ArrayList<>();
        while (!b.isEmpty()) {
            var max = Collections.max(b.entrySet(), Map.Entry.comparingByValue());
            var min = Collections.min(b.entrySet(), Map.Entry.comparingByValue());
            Long to = max.getKey(), from = min.getKey();
            long amt = Math.min(max.getValue(), -min.getValue());
            out.add(new Payment(from, to, amt));
            b.merge(to, -amt, Long::sum);
            b.merge(from, amt, Long::sum);
            b.values().removeIf(v -> v == 0);
        }
        return out;
    }
}
