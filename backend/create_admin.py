
from getpass import getpass

from sqlalchemy.exc import IntegrityError

from app.db.database import SessionLocal
from app.models.user import User
from app.core.security import hash_password


def create_admin():
    print("\n=== CLARIO Admin Account Setup ===\n")

    full_name = input("Admin full name: ").strip()
    email = input("Admin email: ").strip().lower()
    password = getpass("Create admin password: ")
    confirm_password = getpass("Confirm admin password: ")

    if not full_name or not email or not password:
        print("Error: All fields are required.")
        return

    if password != confirm_password:
        print("Error: Passwords do not match.")
        return

    if len(password) < 10:
        print("Error: Use a password with at least 10 characters.")
        return

    db = SessionLocal()

    try:
        existing = db.query(User).filter(
            User.email == email
        ).first()

        if existing:
            print("Error: This email is already registered.")
            return

        admin = User(
            full_name=full_name,
            email=email,
            usn=None,
            hashed_password=hash_password(password),
            role="admin",
            is_active=True,
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("\nAdmin account created successfully.")
        print(f"Admin ID: {admin.id}")
        print(f"Admin email: {admin.email}")
        print(f"Role: {admin.role}")

    except IntegrityError:
        db.rollback()
        print("Error: Account could not be created. Check for duplicate details.")

    except Exception as error:
        db.rollback()
        print(f"Error creating admin account: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
