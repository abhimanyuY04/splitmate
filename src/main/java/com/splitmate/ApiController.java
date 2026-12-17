package com.splitmate;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.*;
@RestController
@RequestMapping("/api")
public class ApiController {
    private final MemberRepo members;
    private final ExpenseRepo expenses;
    private final SettlementRepo paid;
    private final SettlementService service;
    public ApiController(MemberRepo m, ExpenseRepo e, SettlementRepo p, SettlementService s) {
        members = m; expenses = e; paid = p; service = s;
    }

    private Map<Long, Long> balances() {
        var bal = service.balances(expenses.findAll());
        for (Settlement s : paid.findAll()) {
            bal.merge(s.fromId, s.paise, Long::sum);
            bal.merge(s.toId, -s.paise, Long::sum);
        }
        return bal;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary() {
        var bal = balances();
        return Map.of("members", members.findAll(), "expenses", expenses.findAll(),
                "balances", bal, "payments", service.settle(bal), "history", paid.findAll());
    }

    @PostMapping("/members")
    public Member addMember(@RequestBody Member m) { m.id = null; return saveMember(m); }

    @PutMapping("/members/{id}")
    public Member editMember(@PathVariable Long id, @RequestBody Member m) {
        check(members.existsById(id), "Friend not found");
        m.id = id;
        return saveMember(m);
    }

    private Member saveMember(Member m) {
        check(m.name != null && !m.name.isBlank() && m.name.length() <= 40, "Enter a name (max 40 characters)");
        m.name = m.name.trim();
        return members.save(m);
    }

    @DeleteMapping("/members/{id}")
    public void deleteMember(@PathVariable Long id) {
        boolean used = expenses.findAll().stream().anyMatch(e -> id.equals(e.payerId) || e.sharedBy.contains(id))
                || paid.findAll().stream().anyMatch(s -> id.equals(s.fromId) || id.equals(s.toId));
        check(!used, "This friend has transactions and cannot be deleted");
        members.deleteById(id);
    }

    @PostMapping("/expenses")
    public Expense addExpense(@RequestBody Expense e) { e.id = null; return saveExpense(e); }

    @PutMapping("/expenses/{id}")
    public Expense editExpense(@PathVariable Long id, @RequestBody Expense e) {
        check(expenses.existsById(id), "Expense not found");
        e.id = id;
        return saveExpense(e);
    }

    private Expense saveExpense(Expense e) {
        check(e.title != null && !e.title.isBlank() && e.title.length() <= 100, "Enter an expense name");
        check(e.paise > 0 && e.paise <= 1_000_000_000L, "Enter a valid amount");
        check(e.description == null || e.description.length() <= 250, "Description is too long");
        check(e.date != null, "Choose a date");
        check(e.payerId != null && members.existsById(e.payerId), "Choose who paid");
        check(e.sharedBy != null && !e.sharedBy.isEmpty()
                && new HashSet<>(e.sharedBy).size() == e.sharedBy.size()
                && e.sharedBy.stream().allMatch(i -> i != null && members.existsById(i)), "Choose friends to split with");
        check(List.of("EQUAL", "UNEQUAL", "PERCENT").contains(String.valueOf(e.splitType)), "Choose a split type");
        if (e.splitType.equals("EQUAL")) e.splitValues = new HashMap<>();
        else {
            check(e.splitValues != null && e.splitValues.keySet().equals(new HashSet<>(e.sharedBy))
                    && e.splitValues.values().stream().allMatch(v -> v != null && v >= 0 && v <= e.paise + 10000), "Invalid split values");
            long sum = e.splitValues.values().stream().mapToLong(Long::longValue).sum();
            boolean percent = e.splitType.equals("PERCENT");
            check(sum == (percent ? 10000 : e.paise), percent ? "Percentages must add up to 100" : "Shares must add up to the amount");
        }
        return expenses.save(e);
    }

    @DeleteMapping("/expenses/{id}")
    public void delete(@PathVariable Long id) { expenses.deleteById(id); }

    @PostMapping("/settlements")
    public Settlement settle(@RequestBody Settlement s) {
        var bal = balances();
        check(s.fromId != null && s.toId != null && s.paise > 0
                && s.paise <= -bal.getOrDefault(s.fromId, 0L) && s.paise <= bal.getOrDefault(s.toId, 0L),
                "This payment no longer matches the balance");
        s.id = null;
        s.date = LocalDate.now();
        return paid.save(s);
    }

    @DeleteMapping("/settlements/{id}")
    public void undo(@PathVariable Long id) { paid.deleteById(id); }

    private void check(boolean ok, String msg) {
        if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> error(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", ex.getReason()));
    }
}
