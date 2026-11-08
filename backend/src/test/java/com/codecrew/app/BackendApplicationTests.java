package com.codecrew.app;

import com.codecrew.app.entity.User;
import com.codecrew.app.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class BackendApplicationTests {

	@Autowired
	private UserRepository userRepository;

	@Test
	void contextLoads() {
	}

	@Test
	void createsUserWithUuidV7AndTimestamps() {
		User user = userRepository.saveAndFlush(
				User.create("Ada Lovelace", "ada@example.com", "bcrypt-hash"));

		assertNotNull(user.getId());
		assertEquals(7, user.getId().version());
		assertNotNull(user.getCreatedAt());
		assertNotNull(user.getUpdatedAt());
	}
}
