import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# 1. Load data and drop rows where the target 'Price' is missing
data = pd.read_csv("melb_data.csv").dropna(subset=["Price"])

features = [
    "Suburb",
    "Rooms",
    "Type",
    "Method",
    "SellerG",
    "Distance",
    "Postcode",
    "Bedroom2",
    "Bathroom",
    "Car",
    "Landsize",
    "BuildingArea",
    "YearBuilt",
    "CouncilArea",
    "Lattitude",
    "Longtitude",
    "Regionname",
    "Propertycount",
]

X = data[features]
y = data["Price"]

# 2. Separate numeric and categorical columns
# Note: Postcode is treated as a category rather than a continuous number
categorical_cols = [
    "Suburb",
    "Type",
    "Method",
    "SellerG",
    "Postcode",
    "CouncilArea",
    "Regionname",
]
numeric_cols = [col for col in features if col not in categorical_cols]

# 3. Build preprocessing steps for each data type
numeric_transformer = Pipeline(
    steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ]
)

categorical_transformer = Pipeline(
    steps=[
        ("imputer", SimpleImputer(strategy="constant", fill_value="Missing")),
        ("onehot", OneHotEncoder(handle_unknown="ignore")),
    ]
)

preprocessor = ColumnTransformer(
    transformers=[
        ("num", numeric_transformer, numeric_cols),
        ("cat", categorical_transformer, categorical_cols),
    ]
)

# 4. Combine preprocessor with the neural network
model = Pipeline(
    steps=[
        ("preprocessor", preprocessor),
        (
            "regressor",
            MLPRegressor(
                hidden_layer_sizes=(128, 64),
                activation="relu",
                solver="adam",
                max_iter=500,
                early_stopping=True,
                random_state=42,
            ),
        ),
    ]
)

# 5. Split data, train, and evaluate
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
model.fit(X_train, y_train)

predictions = model.predict(X_test)
print(f"Mean Absolute Error: ${mean_absolute_error(y_test, predictions):,.2f}")
print(f"R² Score: {r2_score(y_test, predictions):.3f}")
